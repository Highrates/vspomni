'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AdminCompactBtn, AdminCompactBtnLink } from '@/components/AdminCompactBtn/AdminCompactBtn';
import { AdminCheckbox } from '@/components/admin/AdminCheckbox/AdminCheckbox';
import { adminConfirm } from '@/components/admin/AdminModal/adminConfirm';
import { AdminTextField } from '@/components/AdminTextField/AdminTextField';
import { useToast } from '@/components/Toast/ToastProvider';
import { formatAdminDateTime } from '@/lib/adminFormat';
import { revalidateCmsStorefront } from '@/lib/revalidateCmsStorefront';
import {
  AdminBackendRequestError,
  adminBackendJson,
} from '@/lib/adminBackendFetch';
import catalogStyles from '@/app/(admin)/admin/catalog/catalogAdmin.module.css';
import pn from '@/app/(admin)/admin/catalog/products/productNew.module.css';
import styles from '../Settings.module.css';
import local from './cashbackSettings.module.css';
import {
  CASHBACK_FIELD_LIMITS,
  cashbackDangerousSaveReasons,
  cashbackFieldError,
  cashbackFieldsValid,
  parseCashbackSettingsFields,
  type CashbackNumberField,
} from './cashbackSettingsForm';

type CashbackSettingsApi = {
  enabled: boolean;
  earnPercent: number;
  maxSpendPercent: number;
  expireDays: number;
  minCardAmountRub: number;
  updatedAt?: string | null;
  lastEditedByEmail?: string | null;
};

const NUMBER_FIELDS: Array<{
  field: CashbackNumberField;
  label: string;
}> = [
  { field: 'earnPercent', label: 'Процент начисления, % (0–100)' },
  { field: 'maxSpendPercent', label: 'Макс. доля оплаты баллами, % (0–100)' },
  { field: 'expireDays', label: 'Срок жизни баллов, дней (0–3650, 0 — без срока)' },
  { field: 'minCardAmountRub', label: 'Минимум к оплате картой, ₽ (1–1000)' },
];

const LEAVE_CONFIRM = {
  title: 'Несохранённые изменения',
  message: 'Есть несохранённые изменения. Уйти без сохранения?',
  confirmLabel: 'Уйти',
  danger: true,
} as const;

export function CashbackSettingsClient({
  isSuperAdmin = false,
}: {
  isSuperAdmin?: boolean;
}) {
  const router = useRouter();
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [loadedOk, setLoadedOk] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [enabled, setEnabled] = useState(true);
  const [earnPercent, setEarnPercent] = useState('20');
  const [maxSpendPercent, setMaxSpendPercent] = useState('100');
  const [expireDays, setExpireDays] = useState('365');
  const [minCardAmountRub, setMinCardAmountRub] = useState('1');
  const [saved, setSaved] = useState<{ enabled: boolean; earnPercent: number } | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [lastEditedByEmail, setLastEditedByEmail] = useState<string | null>(null);

  const values: Record<CashbackNumberField, string> = {
    earnPercent,
    maxSpendPercent,
    expireDays,
    minCardAmountRub,
  };
  const setters: Record<CashbackNumberField, (value: string) => void> = {
    earnPercent: setEarnPercent,
    maxSpendPercent: setMaxSpendPercent,
    expireDays: setExpireDays,
    minCardAmountRub: setMinCardAmountRub,
  };

  const fieldsValid = cashbackFieldsValid(values);

  const apply = (row: CashbackSettingsApi) => {
    setEnabled(row.enabled);
    setEarnPercent(String(row.earnPercent));
    setMaxSpendPercent(String(row.maxSpendPercent));
    setExpireDays(String(row.expireDays));
    setMinCardAmountRub(String(row.minCardAmountRub));
    setSaved({ enabled: row.enabled, earnPercent: row.earnPercent });
    setUpdatedAt(row.updatedAt ?? null);
    setLastEditedByEmail(row.lastEditedByEmail ?? null);
    setDirty(false);
  };

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    setLoadedOk(false);
    try {
      const row = await adminBackendJson<CashbackSettingsApi>('cashback/admin/settings');
      apply(row);
      setLoadedOk(true);
    } catch (e) {
      setLoadedOk(false);
      setLoadError(e instanceof AdminBackendRequestError ? e.message : 'Ошибка загрузки');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  useEffect(() => {
    if (!dirty) return;
    let leaving = false;
    const onClick = (event: MouseEvent) => {
      if (leaving || event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest('a');
      if (!anchor) return;
      if (anchor.target && anchor.target !== '_self') return;
      const href = anchor.getAttribute('href');
      if (!href || href.startsWith('#')) return;
      let url: URL;
      try {
        url = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }
      if (url.origin !== window.location.origin) return;
      if (
        url.pathname === window.location.pathname &&
        url.search === window.location.search
      ) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      void adminConfirm(LEAVE_CONFIRM).then((ok) => {
        if (!ok) return;
        leaving = true;
        setDirty(false);
        router.push(`${url.pathname}${url.search}${url.hash}`);
      });
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [dirty, router]);

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    if (!loadedOk || saving || !dirty) return;
    const parsed = parseCashbackSettingsFields(values);
    if (!parsed.ok) return;
    if (saved) {
      const reasons = cashbackDangerousSaveReasons(saved, {
        enabled,
        earnPercent: parsed.values.earnPercent,
      });
      if (reasons.length) {
        const ok = await adminConfirm({
          title: reasons.length > 1 ? 'Подтвердите изменения' : 'Подтвердите изменение',
          message: reasons.join(' '),
          confirmLabel: 'Сохранить',
          danger: true,
        });
        if (!ok) return;
      }
    }
    setSaving(true);
    try {
      const row = await adminBackendJson<CashbackSettingsApi>('cashback/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          enabled,
          ...parsed.values,
        }),
      });
      apply(row);
      showToast('Сохранено');
      const ok = await revalidateCmsStorefront('cashback');
      if (!ok) showToast('Сохранено, но кэш правил на витрине не обновился');
    } catch (err) {
      showToast(err instanceof AdminBackendRequestError ? err.message : 'Ошибка сохранения');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <p className={catalogStyles.lead}>Загрузка…</p>;

  const canSave = loadedOk && dirty && fieldsValid && !saving;

  return (
    <form onSubmit={(e) => void onSave(e)} className={`${catalogStyles.form} ${catalogStyles.formWide}`}>
      <div className={pn.stickyToolbar}>
        <div className={pn.stickyToolbarMain}>
          <div className={pn.stickyToolbarNav}>
            {isSuperAdmin ? (
              <AdminCompactBtnLink href="/admin/settings" variant="outline">
                ← Настройки
              </AdminCompactBtnLink>
            ) : null}
            {dirty ? <span className={pn.dirtyHintInline}>Несохранённые изменения</span> : null}
          </div>
          <h1 className={pn.stickyToolbarTitle}>Кэшбэк</h1>
        </div>
        <div className={pn.stickyToolbarActions}>
          <AdminCompactBtn type="submit" variant="accent" disabled={!canSave}>
            {saving ? 'Сохранение…' : 'Сохранить'}
          </AdminCompactBtn>
        </div>
      </div>

      {loadError ? (
        <div className={catalogStyles.errorBanner} role="alert">
          <span>{loadError}</span>
          <AdminCompactBtn type="button" variant="outline" onClick={() => void load()}>
            Повторить
          </AdminCompactBtn>
          <button
            type="button"
            className={catalogStyles.errorBannerDismiss}
            onClick={() => setLoadError(null)}
            aria-label="Закрыть"
          >
            ×
          </button>
        </div>
      ) : null}

      {!loadedOk ? (
        <p className={catalogStyles.lead}>Не удалось загрузить. Сохранение отключено.</p>
      ) : (
        <div className={`${pn.productFormMain} ${styles.menuFormStack}`}>
          <section className={styles.faqCard}>
            <h2 className={pn.placementHeading}>Программа</h2>
            <details className={local.hintsDetails}>
              <summary className={local.hintsSummary}>Как действуют настройки</summary>
              <ul className={local.hintsList}>
                <li>
                  Новый процент действует для заказов, оформленных после сохранения. Уже оформленные
                  заказы хранят свой процент. Частичный возврат до начисления уменьшает базу: кэшбэк
                  считается от оставшейся оплаты, сначала с товаров. После списания или начисления
                  баллов доступен только полный возврат.
                </li>
                <li>
                  Выключение закрывает списание и начисление по новым заказам. Уже лежащие баллы
                  остаются, а заказы с сохранённым процентом всё ещё начисляются.
                </li>
                <li>
                  Новый срок действует только на будущие начисления и ручные пополнения. У уже
                  выданных пачек дата сгорания не меняется.
                </li>
                <li>
                  Лимит списания и минимум картой начинают действовать на новых оформлениях сразу.
                </li>
              </ul>
            </details>
            {updatedAt || lastEditedByEmail ? (
              <p className={pn.placementHint}>
                {lastEditedByEmail
                  ? `Изменил: ${lastEditedByEmail}`
                  : 'Последнее изменение'}
                {updatedAt ? ` · ${formatAdminDateTime(updatedAt)}` : ''}
              </p>
            ) : null}
            <label className={catalogStyles.labelCheckboxRow}>
              <AdminCheckbox
                className={catalogStyles.adminCheckboxForm}
                checked={enabled}
                onChange={(e) => {
                  setEnabled(e.target.checked);
                  setDirty(true);
                }}
                disabled={saving}
              />
              Программа включена
            </label>
            {NUMBER_FIELDS.map(({ field, label }) => {
              const { min, max } = CASHBACK_FIELD_LIMITS[field];
              return (
                <AdminTextField
                  key={field}
                  label={label}
                  type="number"
                  inputMode="numeric"
                  min={min}
                  max={max}
                  step={1}
                  value={values[field]}
                  error={dirty ? cashbackFieldError(field, values[field]) : undefined}
                  disabled={saving}
                  onChange={(e) => {
                    setters[field](e.target.value);
                    setDirty(true);
                  }}
                />
              );
            })}
            <p className={pn.placementHint}>
              Правила для покупателей:{' '}
              <a href="/admin/settings/cashback/rules">страница cashback</a>
              . Процент, лимит списания, минимум картой и срок на витрине берутся из этих
              настроек.
            </p>
          </section>
        </div>
      )}
    </form>
  );
}
