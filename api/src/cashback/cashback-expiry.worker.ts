import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CashbackService } from './cashback.service';

@Injectable()
export class CashbackExpiryWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(CashbackExpiryWorker.name);
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly cashback: CashbackService,
    private readonly prisma: PrismaService,
  ) {}

  onModuleInit() {
    const ms = 60_000;
    this.timer = setInterval(() => {
      void this.prisma
        .runInRlsTransaction({ userId: '', bypass: true }, () =>
          this.cashback.expireOverdue(),
        )
        .then((n) => {
          if (n > 0) this.logger.log(`Expired ${n} cashback lot(s)`);
        })
        .catch((err) => this.logger.warn(`Cashback expire failed: ${String(err)}`));
      void this.cashback
        .accruePendingOrders()
        .then((n) => {
          if (n > 0) this.logger.log(`Accrued cashback for ${n} pending order(s)`);
        })
        .catch((err) =>
          this.logger.warn(`Cashback pending accrual failed: ${String(err)}`),
        );
    }, ms);
    if (typeof this.timer.unref === 'function') this.timer.unref();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
}
