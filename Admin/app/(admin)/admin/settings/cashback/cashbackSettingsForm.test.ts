import { describe, expect, it } from 'vitest';
import {
  cashbackDangerousSaveReasons,
  cashbackFieldError,
  cashbackFieldsValid,
  parseCashbackIntField,
  parseCashbackSettingsFields,
} from './cashbackSettingsForm';

describe('parseCashbackIntField', () => {
  it('accepts integers inside the range, including bounds', () => {
    expect(parseCashbackIntField('0', 0, 100)).toEqual({ ok: true, value: 0 });
    expect(parseCashbackIntField('100', 0, 100)).toEqual({ ok: true, value: 100 });
    expect(parseCashbackIntField(' 20 ', 0, 100)).toEqual({ ok: true, value: 20 });
  });

  it('rejects empty, text, and decimals instead of coercing them', () => {
    expect(parseCashbackIntField('', 0, 100)).toEqual({
      ok: false,
      error: 'Укажите целое число',
    });
    expect(parseCashbackIntField('abc', 0, 100)).toEqual({
      ok: false,
      error: 'Укажите целое число',
    });
    expect(parseCashbackIntField('20.5', 0, 100)).toEqual({
      ok: false,
      error: 'Укажите целое число',
    });
  });

  it('rejects values outside the allowed range', () => {
    expect(parseCashbackIntField('150', 0, 100)).toEqual({
      ok: false,
      error: 'Допустимо от 0 до 100',
    });
    expect(parseCashbackIntField('0', 1, 1000)).toEqual({
      ok: false,
      error: 'Допустимо от 1 до 1000',
    });
    expect(parseCashbackIntField('3651', 0, 3650)).toEqual({
      ok: false,
      error: 'Допустимо от 0 до 3650',
    });
  });
});

describe('cashback field helpers', () => {
  const valid = {
    earnPercent: '20',
    maxSpendPercent: '100',
    expireDays: '365',
    minCardAmountRub: '1',
  };

  it('maps each field to its own limit', () => {
    expect(cashbackFieldError('earnPercent', '150')).toBe('Допустимо от 0 до 100');
    expect(cashbackFieldError('expireDays', '3651')).toBe('Допустимо от 0 до 3650');
    expect(cashbackFieldError('minCardAmountRub', '0')).toBe('Допустимо от 1 до 1000');
  });

  it('treats a cleared percent as invalid, not as zero', () => {
    expect(cashbackFieldsValid({ ...valid, earnPercent: '' })).toBe(false);
    expect(parseCashbackSettingsFields({ ...valid, earnPercent: '' })).toEqual({
      ok: false,
      errors: { earnPercent: 'Укажите целое число' },
    });
  });
});

describe('cashbackDangerousSaveReasons', () => {
  it('asks before disabling the program or zeroing accrual', () => {
    expect(
      cashbackDangerousSaveReasons(
        { enabled: true, earnPercent: 20 },
        { enabled: false, earnPercent: 20 },
      ),
    ).toHaveLength(1);
    expect(
      cashbackDangerousSaveReasons(
        { enabled: true, earnPercent: 20 },
        { enabled: true, earnPercent: 0 },
      ),
    ).toHaveLength(1);
    expect(
      cashbackDangerousSaveReasons(
        { enabled: true, earnPercent: 20 },
        { enabled: false, earnPercent: 0 },
      ),
    ).toHaveLength(2);
  });

  it('does not reconfirm an already disabled program or a zero percent that did not change', () => {
    expect(
      cashbackDangerousSaveReasons(
        { enabled: false, earnPercent: 0 },
        { enabled: false, earnPercent: 0 },
      ),
    ).toEqual([]);
    expect(
      cashbackDangerousSaveReasons(
        { enabled: true, earnPercent: 20 },
        { enabled: true, earnPercent: 15 },
      ),
    ).toEqual([]);
  });
});
