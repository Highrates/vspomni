import { describe, expect, it } from 'vitest';
import {
  computeCashbackEarnBase,
  computeCashbackEarnPoints,
  computeCashbackMaxSpend,
} from './cashback-math';

describe('cashback math', () => {
  it('начисляет 20% с товаров после скидки, без доставки', () => {
    const base = computeCashbackEarnBase({
      subtotal: 2000,
      discountTotal: 0,
      total: 2300,
    });
    expect(base).toBe(2000);
    expect(computeCashbackEarnPoints(base, 20)).toBe(400);
  });

  it('считает кэшбэк только с денежной части товаров', () => {
    const base = computeCashbackEarnBase({
      subtotal: 2000,
      discountTotal: 0,
      total: 301,
    });
    expect(base).toBe(301);
    expect(computeCashbackEarnPoints(base, 20)).toBe(60);
  });

  it('начисляет кэшбэк с суммы после скидки промокода', () => {
    const base = computeCashbackEarnBase({
      subtotal: 2000,
      discountTotal: 400,
      total: 1900,
    });
    expect(base).toBe(1600);
    expect(computeCashbackEarnPoints(base, 20)).toBe(320);
  });

  it('уменьшает базу начисления на частичный возврат', () => {
    const afterShippingRefund = computeCashbackEarnBase({
      subtotal: 2000,
      discountTotal: 0,
      total: 2300,
      refundedAmount: 300,
    });
    expect(afterShippingRefund).toBe(2000);

    const afterGoodsRefund = computeCashbackEarnBase({
      subtotal: 2000,
      discountTotal: 0,
      total: 2300,
      refundedAmount: 500,
    });
    expect(afterGoodsRefund).toBe(1800);
    expect(computeCashbackEarnPoints(afterGoodsRefund, 20)).toBe(360);
  });

  it('округляет начисление вниз', () => {
    expect(computeCashbackEarnPoints(199, 20)).toBe(39);
  });

  it('оставляет минимум 1 ₽ картой при 100%', () => {
    expect(
      computeCashbackMaxSpend({
        balance: 5000,
        payable: 2300,
        maxSpendPercent: 100,
        minCardAmountRub: 1,
      }),
    ).toBe(2299);
  });

  it('ограничивает списание процентом', () => {
    expect(
      computeCashbackMaxSpend({
        balance: 5000,
        payable: 2000,
        maxSpendPercent: 50,
        minCardAmountRub: 1,
      }),
    ).toBe(1000);
  });
});
