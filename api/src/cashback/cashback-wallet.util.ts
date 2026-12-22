import { BadRequestException } from '@nestjs/common';
import {
  CashbackLedgerKind,
  OrderStatus,
  Prisma,
} from '@prisma/client';
import {
  computeCashbackEarnBase,
  computeCashbackEarnPoints,
  lotExpiresAt,
  normalizeCashbackSettings,
  type CashbackSettingsSnapshot,
} from './cashback-math';
import { withLocalRlsBypass } from './cashback-rls';

type Tx = Prisma.TransactionClient;

type LockedUser = {
  id: string;
  cashbackBalance: number;
  cashbackHeld: number;
};

const PAID_LIKE: OrderStatus[] = [
  OrderStatus.PAID,
  OrderStatus.PACKING,
  OrderStatus.SHIPPED,
  OrderStatus.DELIVERED,
];

export async function loadCashbackSettings(
  tx: Tx | { cashbackSettings: Prisma.CashbackSettingsDelegate },
): Promise<CashbackSettingsSnapshot> {
  const row = await tx.cashbackSettings.findUnique({ where: { id: 'default' } });
  return normalizeCashbackSettings(row);
}

async function lockUser(tx: Tx, userId: string): Promise<LockedUser> {
  const rows = await tx.$queryRaw<LockedUser[]>`
    SELECT id, "cashbackBalance", "cashbackHeld"
    FROM "User"
    WHERE id = ${userId}
    FOR UPDATE
  `;
  const user = rows[0];
  if (!user) throw new BadRequestException('Пользователь не найден');
  return user;
}

async function writeLedger(
  tx: Tx,
  data: {
    userId: string;
    kind: CashbackLedgerKind;
    amount: number;
    balanceAfter: number;
    heldAfter: number;
    orderId?: string | null;
    actorUserId?: string | null;
    note?: string | null;
  },
) {
  await tx.cashbackLedger.create({
    data: {
      userId: data.userId,
      kind: data.kind,
      amount: data.amount,
      balanceAfter: data.balanceAfter,
      heldAfter: data.heldAfter,
      orderId: data.orderId ?? null,
      actorUserId: data.actorUserId ?? null,
      note: data.note ?? null,
    },
  });
}

export function liveCashbackLotWhere(userId: string, now = new Date()) {
  return {
    userId,
    remaining: { gt: 0 },
    OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
  };
}

type CashbackLotAggregateClient = {
  cashbackLot: {
    aggregate: (args: {
      where: ReturnType<typeof liveCashbackLotWhere>;
      _sum: { remaining: true };
    }) => Promise<{ _sum: { remaining: number | null } }>;
  };
};

/** Доступный баланс: только лоты с остатком и неистёкшим сроком. */
export async function sumLiveCashbackBalance(
  db: CashbackLotAggregateClient | Tx,
  userId: string,
  now = new Date(),
): Promise<number> {
  const row = await db.cashbackLot.aggregate({
    where: liveCashbackLotWhere(userId, now),
    _sum: { remaining: true },
  });
  return Math.max(0, Math.floor(row._sum?.remaining ?? 0));
}

/** Записать в кошелёк сумму живых лотов. Отрицательный баланс запрещён. */
export async function persistLiveCashbackBalance(
  tx: Tx,
  userId: string,
  now = new Date(),
): Promise<number> {
  const live = await sumLiveCashbackBalance(tx, userId, now);
  if (live < 0) {
    throw new BadRequestException('Баланс кэшбэка не может быть отрицательным');
  }
  await tx.user.update({
    where: { id: userId },
    data: { cashbackBalance: live },
  });
  return live;
}

async function fifoLots(tx: Tx, userId: string, now: Date) {
  return tx.cashbackLot.findMany({
    where: liveCashbackLotWhere(userId, now),
    orderBy: [
      { expiresAt: { sort: 'asc', nulls: 'last' } },
      { createdAt: 'asc' },
    ],
  });
}

async function consumeLotsFifo(
  tx: Tx,
  userId: string,
  amount: number,
  now: Date,
): Promise<Array<{ lotId: string; amount: number }>> {
  const lots = await fifoLots(tx, userId, now);
  let left = amount;
  const taken: Array<{ lotId: string; amount: number }> = [];
  for (const lot of lots) {
    if (left <= 0) break;
    const take = Math.min(lot.remaining, left);
    if (take <= 0) continue;
    await tx.cashbackLot.update({
      where: { id: lot.id },
      data: { remaining: lot.remaining - take },
    });
    taken.push({ lotId: lot.id, amount: take });
    left -= take;
  }
  if (left > 0) {
    throw new BadRequestException('Недостаточно баллов кэшбэка');
  }
  return taken;
}

async function restoreLotAmount(
  tx: Tx,
  lotId: string,
  amount: number,
  now: Date,
): Promise<{ restored: number; expired: number }> {
  const lot = await tx.cashbackLot.findUnique({ where: { id: lotId } });
  if (!lot || amount <= 0) return { restored: 0, expired: 0 };
  const expired = lot.expiresAt != null && lot.expiresAt.getTime() <= now.getTime();
  if (expired) {
    return { restored: 0, expired: amount };
  }
  await tx.cashbackLot.update({
    where: { id: lot.id },
    data: { remaining: lot.remaining + amount },
  });
  return { restored: amount, expired: 0 };
}

/** Резерв баллов под неоплаченный заказ. */
export async function holdCashbackForOrder(
  tx: Tx,
  opts: { userId: string; orderId: string; amount: number },
): Promise<void> {
  const amount = Math.floor(opts.amount);
  if (amount < 1) return;

  await withLocalRlsBypass(tx, async () => {
    const now = new Date();
    const user = await lockUser(tx, opts.userId);
    const liveBalance = await sumLiveCashbackBalance(tx, opts.userId, now);
    if (liveBalance < amount) {
      throw new BadRequestException('Недостаточно баллов кэшбэка');
    }
    const taken = await consumeLotsFifo(tx, opts.userId, amount, now);
    for (const row of taken) {
      await tx.cashbackHoldAllocation.create({
        data: {
          userId: opts.userId,
          orderId: opts.orderId,
          lotId: row.lotId,
          amount: row.amount,
        },
      });
    }
    const nextHeld = user.cashbackHeld + amount;
    await tx.user.update({
      where: { id: opts.userId },
      data: { cashbackHeld: nextHeld },
    });
    const nextBalance = await persistLiveCashbackBalance(tx, opts.userId, now);
    await writeLedger(tx, {
      userId: opts.userId,
      kind: CashbackLedgerKind.HOLD,
      amount: -amount,
      balanceAfter: nextBalance,
      heldAfter: nextHeld,
      orderId: opts.orderId,
      note: 'Резерв под заказ',
    });
    await tx.order.update({
      where: { id: opts.orderId },
      data: { cashbackSpent: amount, cashbackHeld: true },
    });
  });
}

/** Списать hold после оплаты. */
export async function captureCashbackForOrder(tx: Tx, orderId: string): Promise<void> {
  await withLocalRlsBypass(tx, async () => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        userId: true,
        cashbackSpent: true,
        cashbackHeld: true,
        cashbackCaptured: true,
      },
    });
    if (!order?.userId || !order.cashbackHeld || order.cashbackCaptured) return;
    if (order.cashbackSpent < 1) {
      await tx.order.update({
        where: { id: orderId },
        data: { cashbackHeld: false, cashbackCaptured: true },
      });
      return;
    }

    const user = await lockUser(tx, order.userId);
    await tx.cashbackHoldAllocation.updateMany({
      where: { orderId, released: false, captured: false },
      data: { captured: true },
    });
    const nextHeld = Math.max(0, user.cashbackHeld - order.cashbackSpent);
    await tx.user.update({
      where: { id: order.userId },
      data: { cashbackHeld: nextHeld },
    });
    const nextBalance = await persistLiveCashbackBalance(tx, order.userId);
    await writeLedger(tx, {
      userId: order.userId,
      kind: CashbackLedgerKind.CAPTURE,
      amount: 0,
      balanceAfter: nextBalance,
      heldAfter: nextHeld,
      orderId,
      note: 'Списание баллов после оплаты',
    });
    await tx.order.update({
      where: { id: orderId },
      data: { cashbackHeld: false, cashbackCaptured: true },
    });
  });
}

/** Вернуть hold при отмене неоплаченного заказа. */
export async function releaseCashbackHoldForOrder(
  tx: Tx,
  orderId: string,
  opts?: { note?: string },
): Promise<boolean> {
  return withLocalRlsBypass(tx, async () => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      select: {
        userId: true,
        cashbackSpent: true,
        cashbackHeld: true,
        cashbackCaptured: true,
      },
    });
    if (!order?.userId || !order.cashbackHeld || order.cashbackCaptured) {
      return false;
    }

    const now = new Date();
    const user = await lockUser(tx, order.userId);
    const allocs = await tx.cashbackHoldAllocation.findMany({
      where: { orderId, released: false },
    });
    let restored = 0;
    let expired = 0;
    for (const alloc of allocs) {
      const res = await restoreLotAmount(tx, alloc.lotId, alloc.amount, now);
      restored += res.restored;
      expired += res.expired;
      await tx.cashbackHoldAllocation.update({
        where: { id: alloc.id },
        data: { released: true },
      });
    }
    const nextHeld = Math.max(0, user.cashbackHeld - order.cashbackSpent);
    await tx.user.update({
      where: { id: order.userId },
      data: { cashbackHeld: nextHeld },
    });
    const nextBalance = await persistLiveCashbackBalance(tx, order.userId, now);
    if (restored > 0) {
      await writeLedger(tx, {
        userId: order.userId,
        kind: CashbackLedgerKind.RELEASE,
        amount: restored,
        balanceAfter: nextBalance,
        heldAfter: nextHeld,
        orderId,
        note: opts?.note?.trim() || 'Возврат резерва баллов',
      });
    }
    if (expired > 0) {
      await writeLedger(tx, {
        userId: order.userId,
        kind: CashbackLedgerKind.EXPIRE,
        amount: 0,
        balanceAfter: nextBalance,
        heldAfter: nextHeld,
        orderId,
        note: `Сгорели при возврате резерва: ${expired}`,
      });
    }
    await tx.order.update({
      where: { id: orderId },
      data: { cashbackHeld: false },
    });
    return true;
  });
}

export type CashbackAccrualResult = {
  accrued: number;
  email: string | null;
  orderNumber: string;
};

/**
 * Начислить кэшбэк, если заказ уже в eligible-статусе и ещё не начисляли.
 * Физика — DELIVERED. Покупка сертификата — после PAID.
 */
export async function accrueCashbackForOrder(
  tx: Tx,
  orderId: string,
): Promise<CashbackAccrualResult | null> {
  return withLocalRlsBypass(tx, async () => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        number: true,
        email: true,
        userId: true,
        status: true,
        subtotal: true,
        discountTotal: true,
        total: true,
        refundedAmount: true,
        giftPurchaseDenominationId: true,
        cashbackEarned: true,
        cashbackAccruedAt: true,
        cashbackEarnPercent: true,
      },
    });
    if (!order?.userId || order.cashbackAccruedAt) return null;

    const giftPurchase = Boolean(order.giftPurchaseDenominationId);
    const eligible = giftPurchase
      ? PAID_LIKE.includes(order.status)
      : order.status === OrderStatus.DELIVERED;
    if (!eligible) return null;

    const settings = await loadCashbackSettings(tx);
    if (!settings.enabled && order.cashbackEarnPercent == null) {
      await tx.order.update({
        where: { id: orderId },
        data: { cashbackAccruedAt: new Date(), cashbackEarned: 0, cashbackEarnBase: 0 },
      });
      return null;
    }

    const earnPercent =
      order.cashbackEarnPercent ??
      (settings.enabled ? settings.earnPercent : 0);
    const base = computeCashbackEarnBase({
      subtotal: order.subtotal,
      discountTotal: order.discountTotal,
      total: order.total,
      refundedAmount: order.refundedAmount,
    });
    const points = computeCashbackEarnPoints(base, earnPercent);

    const user = await lockUser(tx, order.userId);
    if (points > 0) {
      await tx.cashbackLot.create({
        data: {
          userId: order.userId,
          orderId: order.id,
          amount: points,
          remaining: points,
          expiresAt: lotExpiresAt(settings.expireDays),
        },
      });
      const nextBalance = await persistLiveCashbackBalance(tx, order.userId);
      await writeLedger(tx, {
        userId: order.userId,
        kind: CashbackLedgerKind.ACCRUAL,
        amount: points,
        balanceAfter: nextBalance,
        heldAfter: user.cashbackHeld,
        orderId: order.id,
        note: `Начисление за заказ ${order.number}`,
      });
    }

    await tx.order.update({
      where: { id: orderId },
      data: {
        cashbackEarned: points,
        cashbackEarnBase: base,
        cashbackEarnPercent: earnPercent,
        cashbackAccruedAt: new Date(),
      },
    });

    if (points < 1) return null;
    return { accrued: points, email: order.email, orderNumber: order.number };
  });
}

export async function accrueEligibleCashbackForUser(
  tx: Tx,
  userId: string,
): Promise<CashbackAccrualResult[]> {
  return withLocalRlsBypass(tx, async () => {
    const orders = await tx.order.findMany({
      where: {
        userId,
        cashbackAccruedAt: null,
        status: { in: PAID_LIKE },
      },
      select: { id: true },
    });
    const out: CashbackAccrualResult[] = [];
    for (const row of orders) {
      const res = await accrueCashbackForOrder(tx, row.id);
      if (res) out.push(res);
    }
    return out;
  });
}

/** Заказы, которые уже можно начислить: доставленные или оплаченная покупка сертификата. */
export async function listPendingCashbackAccrualOrderIds(
  tx: Tx,
  limit = 50,
): Promise<string[]> {
  return withLocalRlsBypass(tx, async () => {
    const orders = await tx.order.findMany({
      where: {
        userId: { not: null },
        cashbackAccruedAt: null,
        OR: [
          { status: OrderStatus.DELIVERED },
          {
            giftPurchaseDenominationId: { not: null },
            status: { in: PAID_LIKE },
          },
        ],
      },
      orderBy: { updatedAt: 'asc' },
      take: Math.max(1, Math.min(limit, 200)),
      select: { id: true },
    });
    return orders.map((row) => row.id);
  });
}

/** Полный возврат: вернуть потраченные баллы и списать начисленные, без минуса. */
export async function reverseCashbackOnFullRefund(
  tx: Tx,
  orderId: string,
  opts?: { actorUserId?: string | null; note?: string },
): Promise<{ refundedSpend: number; clawed: number; shortfall: number }> {
  return withLocalRlsBypass(tx, async () => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      select: {
        userId: true,
        cashbackSpent: true,
        cashbackCaptured: true,
        cashbackHeld: true,
        cashbackEarned: true,
        cashbackAccruedAt: true,
        number: true,
      },
    });
    const empty = { refundedSpend: 0, clawed: 0, shortfall: 0 };
    if (!order?.userId) return empty;

    if (order.cashbackHeld && !order.cashbackCaptured) {
      await releaseCashbackHoldForOrder(tx, orderId, {
        note: 'Возврат резерва при refund',
      });
    }

    const now = new Date();
    let user = await lockUser(tx, order.userId);
    let refundedSpend = 0;
    let expiredOnRestore = 0;

    if (order.cashbackCaptured && order.cashbackSpent > 0) {
      const already = await tx.cashbackLedger.findFirst({
        where: { orderId, kind: CashbackLedgerKind.REFUND_SPEND },
        select: { id: true },
      });
      if (!already) {
        const allocs = await tx.cashbackHoldAllocation.findMany({
          where: { orderId, captured: true, released: false },
        });
        for (const alloc of allocs) {
          const res = await restoreLotAmount(tx, alloc.lotId, alloc.amount, now);
          refundedSpend += res.restored;
          expiredOnRestore += res.expired;
          await tx.cashbackHoldAllocation.update({
            where: { id: alloc.id },
            data: { released: true },
          });
        }
        if (refundedSpend > 0) {
          const nextBalance = await persistLiveCashbackBalance(
            tx,
            order.userId,
            now,
          );
          user = { ...user, cashbackBalance: nextBalance };
          await writeLedger(tx, {
            userId: order.userId,
            kind: CashbackLedgerKind.REFUND_SPEND,
            amount: refundedSpend,
            balanceAfter: nextBalance,
            heldAfter: user.cashbackHeld,
            orderId,
            actorUserId: opts?.actorUserId ?? null,
            note: opts?.note?.trim() || 'Возврат потраченных баллов',
          });
        }
        if (expiredOnRestore > 0) {
          const nextBalance = await persistLiveCashbackBalance(
            tx,
            order.userId,
            now,
          );
          user = { ...user, cashbackBalance: nextBalance };
          await writeLedger(tx, {
            userId: order.userId,
            kind: CashbackLedgerKind.EXPIRE,
            amount: 0,
            balanceAfter: nextBalance,
            heldAfter: user.cashbackHeld,
            orderId,
            note: `Сгорели при возврате списания: ${expiredOnRestore}`,
          });
        }
      }
    }

    let clawed = 0;
    let shortfall = 0;
    if (order.cashbackAccruedAt && order.cashbackEarned > 0) {
      const already = await tx.cashbackLedger.findFirst({
        where: { orderId, kind: CashbackLedgerKind.CLAWBACK },
        select: { id: true },
      });
      if (!already) {
        user = await lockUser(tx, order.userId);
        const want = order.cashbackEarned;
        const liveBalance = await sumLiveCashbackBalance(tx, order.userId, now);
        const take = Math.min(want, liveBalance);
        shortfall = want - take;
        if (take > 0) {
          await consumeLotsFifo(tx, order.userId, take, now);
          clawed = take;
        }
        const nextBalance = await persistLiveCashbackBalance(
          tx,
          order.userId,
          now,
        );
        user = { ...user, cashbackBalance: nextBalance };
        await writeLedger(tx, {
          userId: order.userId,
          kind: CashbackLedgerKind.CLAWBACK,
          amount: -clawed,
          balanceAfter: nextBalance,
          heldAfter: user.cashbackHeld,
          orderId,
          actorUserId: opts?.actorUserId ?? null,
          note:
            shortfall > 0
              ? `Списание начисленного кэшбэка, недостача ${shortfall}`
              : 'Списание начисленного кэшбэка при возврате',
        });
      }
    }

    return { refundedSpend, clawed, shortfall };
  });
}

export async function expireOverdueCashbackLots(tx: Tx): Promise<number> {
  return withLocalRlsBypass(tx, async () => {
    const now = new Date();
    const lots = await tx.cashbackLot.findMany({
      where: { remaining: { gt: 0 }, expiresAt: { lte: now } },
      select: { id: true, userId: true, remaining: true },
      take: 200,
    });
    let n = 0;
    for (const lot of lots) {
      const user = await lockUser(tx, lot.userId);
      const fresh = await tx.cashbackLot.findUnique({ where: { id: lot.id } });
      if (!fresh || fresh.remaining <= 0) continue;
      if (!fresh.expiresAt || fresh.expiresAt.getTime() > now.getTime()) continue;
      const burn = fresh.remaining;
      await tx.cashbackLot.update({
        where: { id: lot.id },
        data: { remaining: 0 },
      });
      const nextBalance = await persistLiveCashbackBalance(tx, lot.userId, now);
      await writeLedger(tx, {
        userId: lot.userId,
        kind: CashbackLedgerKind.EXPIRE,
        amount: -burn,
        balanceAfter: nextBalance,
        heldAfter: user.cashbackHeld,
        note: 'Сгорание баллов по сроку',
      });
      n += 1;
    }
    return n;
  });
}

export async function adjustCashbackBalance(
  tx: Tx,
  opts: {
    userId: string;
    amount: number;
    actorUserId?: string | null;
    note?: string | null;
  },
): Promise<{ balance: number; held: number }> {
  const delta = Math.trunc(opts.amount);
  if (!delta) throw new BadRequestException('Укажите ненулевую сумму корректировки');
  const note = opts.note?.trim();
  if (!note) throw new BadRequestException('Укажите комментарий к корректировке');

  return withLocalRlsBypass(tx, async () => {
    const settings = await loadCashbackSettings(tx);
    const user = await lockUser(tx, opts.userId);
    const now = new Date();
    if (delta > 0) {
      await tx.cashbackLot.create({
        data: {
          userId: opts.userId,
          amount: delta,
          remaining: delta,
          expiresAt: lotExpiresAt(settings.expireDays, now),
        },
      });
      const nextBalance = await persistLiveCashbackBalance(tx, opts.userId, now);
      await writeLedger(tx, {
        userId: opts.userId,
        kind: CashbackLedgerKind.ADJUST,
        amount: delta,
        balanceAfter: nextBalance,
        heldAfter: user.cashbackHeld,
        actorUserId: opts.actorUserId ?? null,
        note,
      });
      return { balance: nextBalance, held: user.cashbackHeld };
    }

    const liveBalance = await sumLiveCashbackBalance(tx, opts.userId, now);
    const want = Math.abs(delta);
    if (want > liveBalance) {
      throw new BadRequestException(
        `Можно списать не больше ${liveBalance} баллов`,
      );
    }
    const take = want;
    if (take < 1) throw new BadRequestException('Недостаточно баллов для списания');
    await consumeLotsFifo(tx, opts.userId, take, now);
    const nextBalance = await persistLiveCashbackBalance(tx, opts.userId, now);
    await writeLedger(tx, {
      userId: opts.userId,
      kind: CashbackLedgerKind.ADJUST,
      amount: -take,
      balanceAfter: nextBalance,
      heldAfter: user.cashbackHeld,
      actorUserId: opts.actorUserId ?? null,
      note,
    });
    return { balance: nextBalance, held: user.cashbackHeld };
  });
}
