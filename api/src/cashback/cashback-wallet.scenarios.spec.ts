import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PrismaClient, type Prisma } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  accrueCashbackForOrder,
  accrueEligibleCashbackForUser,
  adjustCashbackBalance,
  captureCashbackForOrder,
  expireOverdueCashbackLots,
  holdCashbackForOrder,
  releaseCashbackHoldForOrder,
  reverseCashbackOnFullRefund,
  sumLiveCashbackBalance,
} from './cashback-wallet.util';

function loadDatabaseUrl() {
  if (process.env.DATABASE_URL?.trim()) return;
  try {
    const text = readFileSync(resolve(__dirname, '../../.env'), 'utf8');
    const match = /^DATABASE_URL="?([^"\n]+)"?/m.exec(text);
    if (match?.[1]) process.env.DATABASE_URL = match[1];
  } catch {
    /* vitest may run without local .env */
  }
}

loadDatabaseUrl();

const prisma = new PrismaClient();
const PREFIX = `cbw-${Date.now()}`;

type Tx = Prisma.TransactionClient;

async function withBypass<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.user_id', '', true)`;
    await tx.$executeRaw`SELECT set_config('app.rls_bypass', 'on', true)`;
    return fn(tx);
  });
}

async function createUser(suffix: string) {
  return withBypass((tx) =>
    tx.user.create({
      data: {
        email: `${PREFIX}-${suffix}@wallet.test`,
        cashbackBalance: 0,
        cashbackHeld: 0,
      },
    }),
  );
}

async function createLot(
  userId: string,
  amount: number,
  expiresAt: Date | null = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
) {
  return withBypass(async (tx) => {
    const lot = await tx.cashbackLot.create({
      data: { userId, amount, remaining: amount, expiresAt },
    });
    await tx.user.update({
      where: { id: userId },
      data: { cashbackBalance: { increment: amount } },
    });
    return lot;
  });
}

async function createOrder(opts: {
  suffix: string;
  userId?: string | null;
  status?: 'NEW' | 'PAID' | 'DELIVERED';
  subtotal?: number;
  discountTotal?: number;
  shippingCost?: number;
  total?: number;
  refundedAmount?: number;
  cashbackEarnPercent?: number | null;
}) {
  const subtotal = opts.subtotal ?? 2000;
  const discountTotal = opts.discountTotal ?? 0;
  const shippingCost = opts.shippingCost ?? 300;
  const total = opts.total ?? subtotal - discountTotal + shippingCost;
  return withBypass((tx) =>
    tx.order.create({
      data: {
        number: `${PREFIX}-${opts.suffix}`,
        email: `${PREFIX}@wallet.test`,
        phone: '+70000000000',
        userId: opts.userId ?? null,
        status: opts.status ?? 'NEW',
        subtotal,
        discountTotal,
        shippingCost,
        total,
        refundedAmount: opts.refundedAmount ?? 0,
        cashbackEarnPercent: opts.cashbackEarnPercent ?? 20,
      },
    }),
  );
}

async function userMoney(userId: string) {
  return withBypass(async (tx) => {
    const user = await tx.user.findUniqueOrThrow({
      where: { id: userId },
      select: { cashbackBalance: true, cashbackHeld: true },
    });
    const live = await sumLiveCashbackBalance(tx, userId);
    return { ...user, live };
  });
}

async function cleanup() {
  await withBypass(async (tx) => {
    const users = await tx.user.findMany({
      where: { email: { startsWith: PREFIX } },
      select: { id: true },
    });
    const userIds = users.map((row) => row.id);
    const orders = await tx.order.findMany({
      where: { number: { startsWith: PREFIX } },
      select: { id: true },
    });
    const orderIds = orders.map((row) => row.id);
    if (orderIds.length) {
      await tx.cashbackHoldAllocation.deleteMany({
        where: { orderId: { in: orderIds } },
      });
      await tx.cashbackLedger.deleteMany({ where: { orderId: { in: orderIds } } });
      await tx.cashbackLot.deleteMany({ where: { orderId: { in: orderIds } } });
    }
    if (userIds.length) {
      await tx.cashbackHoldAllocation.deleteMany({
        where: { userId: { in: userIds } },
      });
      await tx.cashbackLedger.deleteMany({ where: { userId: { in: userIds } } });
      await tx.cashbackLot.deleteMany({ where: { userId: { in: userIds } } });
      await tx.order.deleteMany({ where: { userId: { in: userIds } } });
      await tx.user.deleteMany({ where: { id: { in: userIds } } });
    }
    if (orderIds.length) {
      await tx.order.deleteMany({ where: { id: { in: orderIds } } });
    }
  });
}

describe('cashback wallet money scenarios', () => {
  beforeAll(async () => {
    await prisma.$connect();
    await cleanup();
  });

  afterAll(async () => {
    await cleanup();
    await prisma.$disconnect();
  });

  it('держит, списывает и возвращает резерв', async () => {
    const user = await createUser('hold');
    const lot = await createLot(user.id, 500);
    const order = await createOrder({ suffix: 'hold', userId: user.id });

    await withBypass((tx) =>
      holdCashbackForOrder(tx, {
        userId: user.id,
        orderId: order.id,
        amount: 120,
      }),
    );
    expect(await userMoney(user.id)).toEqual({
      cashbackBalance: 380,
      cashbackHeld: 120,
      live: 380,
    });
    const heldLot = await withBypass((tx) =>
      tx.cashbackLot.findUniqueOrThrow({ where: { id: lot.id } }),
    );
    expect(heldLot.remaining).toBe(380);

    await withBypass((tx) => captureCashbackForOrder(tx, order.id));
    expect(await userMoney(user.id)).toEqual({
      cashbackBalance: 380,
      cashbackHeld: 0,
      live: 380,
    });
    const captured = await withBypass((tx) =>
      tx.order.findUniqueOrThrow({
        where: { id: order.id },
        select: { cashbackHeld: true, cashbackCaptured: true, cashbackSpent: true },
      }),
    );
    expect(captured).toEqual({
      cashbackHeld: false,
      cashbackCaptured: true,
      cashbackSpent: 120,
    });
  });

  it('возвращает hold при отмене неоплаченного заказа', async () => {
    const user = await createUser('release');
    await createLot(user.id, 200);
    const order = await createOrder({ suffix: 'release', userId: user.id });

    await withBypass((tx) =>
      holdCashbackForOrder(tx, {
        userId: user.id,
        orderId: order.id,
        amount: 80,
      }),
    );
    const released = await withBypass((tx) =>
      releaseCashbackHoldForOrder(tx, order.id),
    );
    expect(released).toBe(true);
    expect(await userMoney(user.id)).toEqual({
      cashbackBalance: 200,
      cashbackHeld: 0,
      live: 200,
    });
  });

  it('сжигает просроченный лот', async () => {
    const overdue = await withBypass((tx) =>
      tx.cashbackLot.count({
        where: { remaining: { gt: 0 }, expiresAt: { lte: new Date() } },
      }),
    );
    expect(overdue).toBe(0);

    const user = await createUser('expire');
    await createLot(user.id, 70, new Date(Date.now() - 60_000));
    const burned = await withBypass((tx) => expireOverdueCashbackLots(tx));
    expect(burned).toBeGreaterThanOrEqual(1);
    expect(await userMoney(user.id)).toEqual({
      cashbackBalance: 0,
      cashbackHeld: 0,
      live: 0,
    });
  });

  it('при полном возврате отдаёт списание и списывает начисление', async () => {
    const user = await createUser('refund');
    await createLot(user.id, 300);
    const order = await createOrder({
      suffix: 'refund',
      userId: user.id,
      status: 'DELIVERED',
    });

    await withBypass((tx) =>
      holdCashbackForOrder(tx, {
        userId: user.id,
        orderId: order.id,
        amount: 100,
      }),
    );
    await withBypass((tx) => captureCashbackForOrder(tx, order.id));
    const accrued = await withBypass((tx) => accrueCashbackForOrder(tx, order.id));
    expect(accrued?.accrued).toBe(400);
    expect((await userMoney(user.id)).live).toBe(600);

    const reversed = await withBypass((tx) =>
      reverseCashbackOnFullRefund(tx, order.id),
    );
    expect(reversed).toEqual({ refundedSpend: 100, clawed: 400, shortfall: 0 });
    expect(await userMoney(user.id)).toEqual({
      cashbackBalance: 300,
      cashbackHeld: 0,
      live: 300,
    });
  });

  it('фиксирует недостачу clawback, если начисление уже потрачено', async () => {
    const user = await createUser('shortfall');
    const earnOrder = await createOrder({
      suffix: 'short-earn',
      userId: user.id,
      status: 'DELIVERED',
    });
    const accrued = await withBypass((tx) =>
      accrueCashbackForOrder(tx, earnOrder.id),
    );
    expect(accrued?.accrued).toBe(400);

    const spendOrder = await createOrder({
      suffix: 'short-spend',
      userId: user.id,
    });
    await withBypass((tx) =>
      holdCashbackForOrder(tx, {
        userId: user.id,
        orderId: spendOrder.id,
        amount: 400,
      }),
    );
    await withBypass((tx) => captureCashbackForOrder(tx, spendOrder.id));

    const reversed = await withBypass((tx) =>
      reverseCashbackOnFullRefund(tx, earnOrder.id),
    );
    expect(reversed).toEqual({ refundedSpend: 0, clawed: 0, shortfall: 400 });
    expect(await userMoney(user.id)).toEqual({
      cashbackBalance: 0,
      cashbackHeld: 0,
      live: 0,
    });
  });

  it('уменьшает начисление после частичного возврата до доставки', async () => {
    const user = await createUser('partial');
    const order = await createOrder({
      suffix: 'partial',
      userId: user.id,
      status: 'PAID',
      refundedAmount: 500,
    });
    const tooEarly = await withBypass((tx) =>
      accrueCashbackForOrder(tx, order.id),
    );
    expect(tooEarly).toBeNull();

    await withBypass((tx) =>
      tx.order.update({
        where: { id: order.id },
        data: { status: 'DELIVERED' },
      }),
    );
    const accrued = await withBypass((tx) =>
      accrueCashbackForOrder(tx, order.id),
    );
    expect(accrued?.accrued).toBe(360);
    const stored = await withBypass((tx) =>
      tx.order.findUniqueOrThrow({
        where: { id: order.id },
        select: { cashbackEarnBase: true, cashbackEarned: true },
      }),
    );
    expect(stored).toEqual({ cashbackEarnBase: 1800, cashbackEarned: 360 });
  });

  it('пересчитывает cashbackBalance по живым лотам и не уходит в минус', async () => {
    const user = await createUser('sync');
    await createLot(user.id, 80);
    await withBypass((tx) =>
      tx.cashbackLot.create({
        data: {
          userId: user.id,
          amount: 40,
          remaining: 40,
          expiresAt: new Date(Date.now() - 60_000),
        },
      }),
    );
    await withBypass((tx) =>
      tx.user.update({
        where: { id: user.id },
        data: { cashbackBalance: 20 },
      }),
    );

    const order = await createOrder({ suffix: 'sync', userId: user.id });
    await withBypass((tx) =>
      holdCashbackForOrder(tx, {
        userId: user.id,
        orderId: order.id,
        amount: 50,
      }),
    );
    expect(await userMoney(user.id)).toEqual({
      cashbackBalance: 30,
      cashbackHeld: 50,
      live: 30,
    });

    await expect(
      withBypass((tx) =>
        adjustCashbackBalance(tx, {
          userId: user.id,
          amount: 10,
          note: '   ',
        }),
      ),
    ).rejects.toThrow(/комментарий/);
  });

  it('догоняет начисление после привязки гостевого заказа', async () => {
    const user = await createUser('claim');
    const order = await createOrder({
      suffix: 'claim',
      userId: null,
      status: 'DELIVERED',
    });
    const missed = await withBypass((tx) =>
      accrueCashbackForOrder(tx, order.id),
    );
    expect(missed).toBeNull();

    await withBypass((tx) =>
      tx.order.update({
        where: { id: order.id },
        data: { userId: user.id },
      }),
    );
    const first = await withBypass((tx) =>
      accrueEligibleCashbackForUser(tx, user.id),
    );
    expect(first).toHaveLength(1);
    expect(first[0]?.accrued).toBe(400);
    expect((await userMoney(user.id)).live).toBe(400);

    const second = await withBypass((tx) =>
      accrueEligibleCashbackForUser(tx, user.id),
    );
    expect(second).toHaveLength(0);
    expect((await userMoney(user.id)).live).toBe(400);
  });
});
