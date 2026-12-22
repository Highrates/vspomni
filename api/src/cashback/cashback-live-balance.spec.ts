import { describe, expect, it, vi } from 'vitest';
import {
  liveCashbackLotWhere,
  sumLiveCashbackBalance,
} from './cashback-wallet.util';

describe('sumLiveCashbackBalance', () => {
  it('считает только неистёкшие лоты с остатком', async () => {
    const now = new Date('2026-12-22T10:00:00.000Z');
    const aggregate = vi.fn(async () => ({ _sum: { remaining: 70 } }));
    const balance = await sumLiveCashbackBalance(
      { cashbackLot: { aggregate } } as never,
      'u1',
      now,
    );
    expect(balance).toBe(70);
    expect(aggregate).toHaveBeenCalledWith({
      where: liveCashbackLotWhere('u1', now),
      _sum: { remaining: true },
    });
    expect(liveCashbackLotWhere('u1', now)).toEqual({
      userId: 'u1',
      remaining: { gt: 0 },
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    });
  });

  it('возвращает 0, если живых лотов нет', async () => {
    const aggregate = vi.fn(async () => ({ _sum: { remaining: null } }));
    await expect(
      sumLiveCashbackBalance({ cashbackLot: { aggregate } } as never, 'u1'),
    ).resolves.toBe(0);
  });
});
