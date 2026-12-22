import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import {
  computeCashbackEarnPoints,
  computeCashbackMaxSpend,
  normalizeCashbackSettings,
} from './cashback-math';
import {
  accrueCashbackForOrder,
  accrueEligibleCashbackForUser,
  adjustCashbackBalance,
  expireOverdueCashbackLots,
  listPendingCashbackAccrualOrderIds,
  loadCashbackSettings,
  liveCashbackLotWhere,
  sumLiveCashbackBalance,
  type CashbackAccrualResult,
} from './cashback-wallet.util';
import type {
  AdjustCashbackDto,
  UpdateCashbackSettingsDto,
} from './dto/cashback.dto';

@Injectable()
export class CashbackService {
  private readonly logger = new Logger(CashbackService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
  ) {}

  async getPublicSettings() {
    const settings = await loadCashbackSettings(this.prisma);
    return {
      enabled: settings.enabled,
      earnPercent: settings.earnPercent,
      maxSpendPercent: settings.maxSpendPercent,
      minCardAmountRub: settings.minCardAmountRub,
      expireDays: settings.expireDays,
    };
  }

  private toAdminSettings(row: {
    enabled: boolean;
    earnPercent: number;
    maxSpendPercent: number;
    expireDays: number;
    minCardAmountRub: number;
    updatedAt: Date;
    lastEditedByEmail: string | null;
  }) {
    return {
      ...normalizeCashbackSettings(row),
      updatedAt: row.updatedAt.toISOString(),
      lastEditedByEmail: row.lastEditedByEmail ?? null,
    };
  }

  async getAdminSettings() {
    const row = await this.prisma.cashbackSettings.upsert({
      where: { id: 'default' },
      create: { id: 'default' },
      update: {},
    });
    return this.toAdminSettings(row);
  }

  async updateAdminSettings(
    dto: UpdateCashbackSettingsDto,
    actor: { userId: string; email?: string },
  ) {
    const current = await loadCashbackSettings(this.prisma);
    const next = normalizeCashbackSettings({
      enabled: dto.enabled ?? current.enabled,
      earnPercent: dto.earnPercent ?? current.earnPercent,
      maxSpendPercent: dto.maxSpendPercent ?? current.maxSpendPercent,
      expireDays: dto.expireDays ?? current.expireDays,
      minCardAmountRub: dto.minCardAmountRub ?? current.minCardAmountRub,
    });
    let lastEditedByEmail = actor.email?.trim() || null;
    if (!lastEditedByEmail) {
      const user = await this.prisma.user.findUnique({
        where: { id: actor.userId },
        select: { email: true },
      });
      lastEditedByEmail = user?.email ?? null;
    }
    const audit = {
      lastEditedByUserId: actor.userId,
      lastEditedByEmail,
    };
    const row = await this.prisma.cashbackSettings.upsert({
      where: { id: 'default' },
      create: { id: 'default', ...next, ...audit },
      update: { ...next, ...audit },
    });
    return this.toAdminSettings(row);
  }

  async getMe(userId: string) {
    const now = new Date();
    const [user, settings, liveBalance, lots, ledgerPage] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: userId },
        select: { cashbackHeld: true },
      }),
      loadCashbackSettings(this.prisma),
      sumLiveCashbackBalance(this.prisma, userId, now),
      this.prisma.cashbackLot.findMany({
        where: liveCashbackLotWhere(userId, now),
        orderBy: [{ expiresAt: 'asc' }, { createdAt: 'asc' }],
        select: {
          id: true,
          remaining: true,
          amount: true,
          expiresAt: true,
          createdAt: true,
        },
        take: 50,
      }),
      this.getLedger(userId, 1, 40),
    ]);
    if (!user) throw new NotFoundException('Пользователь не найден');
    const soonest = lots.find((l) => l.expiresAt)?.expiresAt ?? null;
    return {
      enabled: settings.enabled,
      earnPercent: settings.earnPercent,
      maxSpendPercent: settings.maxSpendPercent,
      minCardAmountRub: settings.minCardAmountRub,
      expireDays: settings.expireDays,
      balance: liveBalance,
      held: user.cashbackHeld,
      soonestExpiresAt: soonest?.toISOString() ?? null,
      lots: lots.map((l) => ({
        id: l.id,
        remaining: l.remaining,
        amount: l.amount,
        expiresAt: l.expiresAt?.toISOString() ?? null,
        createdAt: l.createdAt.toISOString(),
      })),
      ledger: ledgerPage.ledger,
      ledgerTotal: ledgerPage.ledgerTotal,
      ledgerPage: ledgerPage.ledgerPage,
      ledgerLimit: ledgerPage.ledgerLimit,
      ledgerHasMore: ledgerPage.ledgerHasMore,
    };
  }

  async getLedger(userId: string, pageRaw?: number, limitRaw?: number) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });
    if (!user) throw new NotFoundException('Пользователь не найден');
    const ledgerPage = Math.max(1, Math.floor(pageRaw ?? 1) || 1);
    const ledgerLimit = Math.min(100, Math.max(1, Math.floor(limitRaw ?? 40) || 40));
    const [ledgerTotal, ledger] = await Promise.all([
      this.prisma.cashbackLedger.count({ where: { userId } }),
      this.prisma.cashbackLedger.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        skip: (ledgerPage - 1) * ledgerLimit,
        take: ledgerLimit,
        select: {
          id: true,
          kind: true,
          amount: true,
          balanceAfter: true,
          orderId: true,
          note: true,
          createdAt: true,
        },
      }),
    ]);
    return {
      ledger: ledger.map((r) => ({
        id: r.id,
        kind: r.kind,
        amount: r.amount,
        balanceAfter: r.balanceAfter,
        orderId: r.orderId,
        note: r.note,
        createdAt: r.createdAt.toISOString(),
      })),
      ledgerTotal,
      ledgerPage,
      ledgerLimit,
      ledgerHasMore: ledgerPage * ledgerLimit < ledgerTotal,
    };
  }

  /** Подсказка для витрины. Лимит списания при создании заказа считает сервер сам. */
  async quote(userId: string, payable: number, goodsAmount?: number) {
    const now = new Date();
    const [user, settings, liveBalance] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: userId },
        select: { cashbackHeld: true },
      }),
      loadCashbackSettings(this.prisma),
      sumLiveCashbackBalance(this.prisma, userId, now),
    ]);
    if (!user) throw new NotFoundException('Пользователь не найден');
    const maxSpend = settings.enabled
      ? computeCashbackMaxSpend({
          balance: liveBalance,
          payable,
          maxSpendPercent: settings.maxSpendPercent,
          minCardAmountRub: settings.minCardAmountRub,
        })
      : 0;
    const goods = Math.max(0, Math.floor(goodsAmount ?? payable));
    const estimatedEarn = settings.enabled
      ? computeCashbackEarnPoints(Math.min(goods, payable), settings.earnPercent)
      : 0;
    return {
      enabled: settings.enabled,
      balance: liveBalance,
      held: user.cashbackHeld,
      maxSpend,
      earnPercent: settings.earnPercent,
      maxSpendPercent: settings.maxSpendPercent,
      minCardAmountRub: settings.minCardAmountRub,
      estimatedEarn,
    };
  }

  async getUserAdmin(userId: string) {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, role: 'USER' },
      select: {
        id: true,
        email: true,
        cashbackHeld: true,
      },
    });
    if (!user) throw new NotFoundException('Пользователь не найден');
    const liveBalance = await sumLiveCashbackBalance(this.prisma, userId);
    const [lots, ledger] = await Promise.all([
      this.prisma.cashbackLot.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      this.prisma.cashbackLedger.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 80,
      }),
    ]);
    return {
      userId: user.id,
      email: user.email,
      balance: liveBalance,
      held: user.cashbackHeld,
      lots: lots.map((l) => ({
        id: l.id,
        orderId: l.orderId,
        amount: l.amount,
        remaining: l.remaining,
        expiresAt: l.expiresAt?.toISOString() ?? null,
        createdAt: l.createdAt.toISOString(),
      })),
      ledger: ledger.map((r) => ({
        id: r.id,
        kind: r.kind,
        amount: r.amount,
        balanceAfter: r.balanceAfter,
        heldAfter: r.heldAfter,
        orderId: r.orderId,
        actorUserId: r.actorUserId,
        note: r.note,
        createdAt: r.createdAt.toISOString(),
      })),
    };
  }

  async adjustUser(userId: string, dto: AdjustCashbackDto, actorUserId: string) {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, role: 'USER' },
      select: { id: true },
    });
    if (!user) throw new NotFoundException('Пользователь не найден');
    if (!dto.amount) throw new BadRequestException('Укажите сумму корректировки');
    const note = dto.note?.trim();
    if (!note) throw new BadRequestException('Укажите комментарий к корректировке');
    await this.prisma.$transaction((tx) =>
      adjustCashbackBalance(tx, {
        userId,
        amount: dto.amount,
        actorUserId,
        note,
      }),
    );
    return this.getUserAdmin(userId);
  }

  async expireOverdue(): Promise<number> {
    let total = 0;
    for (let i = 0; i < 20; i++) {
      const n = await this.prisma.$transaction((tx) => expireOverdueCashbackLots(tx));
      total += n;
      if (n < 200) break;
    }
    return total;
  }

  async accrueClaimedOrders(userId: string): Promise<void> {
    const results = await this.prisma.$transaction((tx) =>
      accrueEligibleCashbackForUser(tx, userId),
    );
    await this.notifyAccruals(results);
  }

  /** Фоновый догон: заказы с пустым cashbackAccruedAt, которые уже можно начислить. */
  async accruePendingOrders(limit = 50): Promise<number> {
    const ids = await this.prisma.runInRlsTransaction(
      { userId: '', bypass: true },
      () =>
        this.prisma.$transaction((tx) =>
          listPendingCashbackAccrualOrderIds(tx, limit),
        ),
    );
    let accrued = 0;
    for (const orderId of ids) {
      try {
        const result = await this.prisma.runInRlsTransaction(
          { userId: '', bypass: true },
          () => this.prisma.$transaction((tx) => accrueCashbackForOrder(tx, orderId)),
        );
        if (result) {
          await this.notifyAccruals([result]);
          accrued += 1;
        }
      } catch (err) {
        this.logger.error(
          `accruePendingOrders ${orderId}: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }
    return accrued;
  }

  async notifyAccruals(results: CashbackAccrualResult[]): Promise<void> {
    for (const row of results) {
      if (!row.email?.trim() || row.accrued < 1) continue;
      await this.notifyAccrued(row.email.trim(), row.accrued, row.orderNumber);
    }
  }

  async notifyAccrued(to: string, points: number, orderNumber: string): Promise<void> {
    const subject = `Вам начислено ${points} баллов`;
    const text = `Вам начислено ${points} баллов кэшбэка за заказ ${orderNumber}. 1 балл = 1 ₽, их можно потратить на следующий заказ.`;
    const html = `<p>Вам начислено <strong>${points}</strong> баллов кэшбэка за заказ ${orderNumber}.</p><p>1 балл = 1 ₽, их можно потратить на следующий заказ.</p>`;
    try {
      await this.mail.sendRaw({ to, subject, text, html });
    } catch {
      /* письмо не должно ломать начисление */
    }
  }
}
