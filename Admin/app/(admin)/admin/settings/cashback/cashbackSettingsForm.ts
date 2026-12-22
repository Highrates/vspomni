export const CASHBACK_FIELD_LIMITS = {
  earnPercent: { min: 0, max: 100 },
  maxSpendPercent: { min: 0, max: 100 },
  expireDays: { min: 0, max: 3650 },
  minCardAmountRub: { min: 1, max: 1000 },
} as const;

export type CashbackNumberField = keyof typeof CASHBACK_FIELD_LIMITS;

export type CashbackNumberParse =
  | { ok: true; value: number }
  | { ok: false; error: string };

const INTEGER_RE = /^-?\d+$/;

export function parseCashbackIntField(
  raw: string,
  min: number,
  max: number,
): CashbackNumberParse {
  const trimmed = raw.trim();
  if (!trimmed || !INTEGER_RE.test(trimmed)) {
    return { ok: false, error: 'Укажите целое число' };
  }
  const value = Number(trimmed);
  if (!Number.isSafeInteger(value)) {
    return { ok: false, error: 'Укажите целое число' };
  }
  if (value < min || value > max) {
    return { ok: false, error: `Допустимо от ${min} до ${max}` };
  }
  return { ok: true, value };
}

export function cashbackFieldError(
  field: CashbackNumberField,
  raw: string,
): string | undefined {
  const { min, max } = CASHBACK_FIELD_LIMITS[field];
  const parsed = parseCashbackIntField(raw, min, max);
  return parsed.ok ? undefined : parsed.error;
}

export function cashbackFieldsValid(values: Record<CashbackNumberField, string>): boolean {
  return (Object.keys(CASHBACK_FIELD_LIMITS) as CashbackNumberField[]).every(
    (field) => cashbackFieldError(field, values[field]) == null,
  );
}

export function parseCashbackSettingsFields(values: Record<CashbackNumberField, string>):
  | { ok: true; values: Record<CashbackNumberField, number> }
  | { ok: false; errors: Partial<Record<CashbackNumberField, string>> } {
  const errors: Partial<Record<CashbackNumberField, string>> = {};
  const parsedValues = {} as Record<CashbackNumberField, number>;
  for (const field of Object.keys(CASHBACK_FIELD_LIMITS) as CashbackNumberField[]) {
    const { min, max } = CASHBACK_FIELD_LIMITS[field];
    const parsed = parseCashbackIntField(values[field], min, max);
    if (!parsed.ok) errors[field] = parsed.error;
    else parsedValues[field] = parsed.value;
  }
  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, values: parsedValues };
}

export function cashbackDangerousSaveReasons(
  saved: { enabled: boolean; earnPercent: number },
  next: { enabled: boolean; earnPercent: number },
): string[] {
  const reasons: string[] = [];
  if (saved.enabled && !next.enabled) {
    reasons.push(
      'Программа будет выключена: списание и начисление по новым заказам закроются. Уже лежащие баллы останутся, заказы с сохранённым процентом всё ещё начислятся.',
    );
  }
  if (saved.earnPercent !== 0 && next.earnPercent === 0) {
    reasons.push(
      'Процент начисления станет 0%. Новые заказы не получат баллы, пока процент не увеличат.',
    );
  }
  return reasons;
}
