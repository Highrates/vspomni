/** Расчёты кэшбэка: целые рубли / баллы, 1 балл = 1 ₽. */

export type CashbackSettingsSnapshot = {
  enabled: boolean;
  earnPercent: number;
  maxSpendPercent: number;
  expireDays: number;
  minCardAmountRub: number;
};

export const CASHBACK_DEFAULTS: CashbackSettingsSnapshot = {
  enabled: true,
  earnPercent: 20,
  maxSpendPercent: 100,
  expireDays: 365,
  minCardAmountRub: 1,
};

export function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.floor(value)));
}

export function normalizeCashbackSettings(
  row?: Partial<CashbackSettingsSnapshot> | null,
): CashbackSettingsSnapshot {
  return {
    enabled: row?.enabled ?? CASHBACK_DEFAULTS.enabled,
    earnPercent: clampPercent(row?.earnPercent ?? CASHBACK_DEFAULTS.earnPercent),
    maxSpendPercent: clampPercent(
      row?.maxSpendPercent ?? CASHBACK_DEFAULTS.maxSpendPercent,
    ),
    expireDays: Math.max(0, Math.floor(row?.expireDays ?? CASHBACK_DEFAULTS.expireDays)),
    minCardAmountRub: Math.max(
      1,
      Math.floor(row?.minCardAmountRub ?? CASHBACK_DEFAULTS.minCardAmountRub),
    ),
  };
}

/**
 * База начисления: товары после скидок, оплаченные деньгами (не доставка, не баллы).
 * Частичный возврат уменьшает оставшуюся оплату картой: деньги сначала закрывают товары.
 */
export function computeCashbackEarnBase(opts: {
  subtotal: number;
  discountTotal: number;
  total: number;
  refundedAmount?: number;
}): number {
  const goods = Math.max(
    0,
    Math.floor(opts.subtotal) - Math.floor(opts.discountTotal),
  );
  const card = Math.max(
    0,
    Math.floor(opts.total) - Math.max(0, Math.floor(opts.refundedAmount ?? 0)),
  );
  return Math.min(goods, card);
}

export function computeCashbackEarnPoints(base: number, earnPercent: number): number {
  return Math.floor((Math.max(0, Math.floor(base)) * clampPercent(earnPercent)) / 100);
}

/**
 * Максимум баллов к списанию.
 * Карта всегда оставляет не меньше minCardAmountRub.
 */
export function computeCashbackMaxSpend(opts: {
  balance: number;
  payable: number;
  maxSpendPercent: number;
  minCardAmountRub: number;
}): number {
  const payable = Math.max(0, Math.floor(opts.payable));
  const minCard = Math.max(1, Math.floor(opts.minCardAmountRub));
  if (payable <= minCard) return 0;
  const byPercent = Math.floor((payable * clampPercent(opts.maxSpendPercent)) / 100);
  const byCard = payable - minCard;
  return Math.max(
    0,
    Math.min(Math.floor(opts.balance), byPercent, byCard),
  );
}

export function lotExpiresAt(expireDays: number, from = new Date()): Date | null {
  if (expireDays <= 0) return null;
  return new Date(from.getTime() + expireDays * 24 * 60 * 60 * 1000);
}
