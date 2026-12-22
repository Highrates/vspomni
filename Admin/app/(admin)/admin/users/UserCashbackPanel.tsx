'use client';

import { useCallback, useEffect, useState } from 'react';
import { AdminCompactBtn } from '@/components/AdminCompactBtn/AdminCompactBtn';
import { AdminTextField } from '@/components/AdminTextField/AdminTextField';
import {
  AdminBackendRequestError,
  adminBackendJson,
} from '@/lib/adminBackendFetch';
import { formatAdminDateTime } from '@/lib/adminFormat';
import styles from '@/app/(admin)/admin/catalog/catalogAdmin.module.css';

type CashbackAdminUser = {
  balance: number;
  held: number;
  lots: Array<{
    id: string;
    orderId: string | null;
    amount: number;
    remaining: number;
    expiresAt: string | null;
    createdAt: string;
  }>;
  ledger: Array<{
    id: string;
    kind: string;
    amount: number;
    balanceAfter: number;
    note: string | null;
    createdAt: string;
  }>;
};

export function UserCashbackPanel({
  userId,
  canAdjust = false,
}: {
  userId: string;
  canAdjust?: boolean;
}) {
  const [data, setData] = useState<CashbackAdminUser | null>(null);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const row = await adminBackendJson<CashbackAdminUser>(`cashback/admin/users/${userId}`);
      setData(row);
      setError(null);
    } catch (e) {
      setError(e instanceof AdminBackendRequestError ? e.message : 'Не удалось загрузить кэшбэк');
    }
  }, [userId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function adjust() {
    const n = Math.trunc(Number(amount));
    const comment = note.trim();
    if (!n || !comment) return;
    setBusy(true);
    try {
      const row = await adminBackendJson<CashbackAdminUser>(
        `cashback/admin/users/${userId}/adjust`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ amount: n, note: comment }),
        },
      );
      setData(row);
      setAmount('');
      setNote('');
      setError(null);
    } catch (e) {
      setError(e instanceof AdminBackendRequestError ? e.message : 'Ошибка корректировки');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h2 className={styles.sectionTitle}>Кэшбэк</h2>
      {error ? <p className={styles.muted}>{error}</p> : null}
      <dl className={styles.detailDl}>
        <div className={styles.detailDlRow}>
          <dt>Баланс</dt>
          <dd>{data ? `${data.balance} баллов` : '—'}</dd>
        </div>
        <div className={styles.detailDlRow}>
          <dt>В резерве</dt>
          <dd>{data ? `${data.held}` : '—'}</dd>
        </div>
      </dl>
      {canAdjust ? (
        <>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <AdminTextField
              label="Корректировка (+/− баллы)"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
            <AdminTextField
              label="Комментарий"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
          <div className="mt-2">
            <AdminCompactBtn
              type="button"
              variant="outline"
              disabled={busy || !Math.trunc(Number(amount)) || !note.trim()}
              onClick={() => void adjust()}
            >
              Применить
            </AdminCompactBtn>
          </div>
        </>
      ) : (
        <p className={styles.muted}>
          Корректировка баланса доступна сотрудникам с правом «Кэшбэк: корректировка баланса».
        </p>
      )}
      {data?.lots.length ? (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Лот</th>
              <th>Остаток</th>
              <th>Сумма</th>
              <th>Срок</th>
            </tr>
          </thead>
          <tbody>
            {data.lots.map((lot) => (
              <tr key={lot.id}>
                <td>{formatAdminDateTime(lot.createdAt)}</td>
                <td>{lot.remaining}</td>
                <td>{lot.amount}</td>
                <td>{lot.expiresAt ? formatAdminDateTime(lot.expiresAt) : 'без срока'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      {data?.ledger.length ? (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Когда</th>
              <th>Тип</th>
              <th>Сумма</th>
              <th>Баланс</th>
            </tr>
          </thead>
          <tbody>
            {data.ledger.slice(0, 20).map((row) => (
              <tr key={row.id}>
                <td>{formatAdminDateTime(row.createdAt)}</td>
                <td>{row.kind}</td>
                <td>{row.amount}</td>
                <td>{row.balanceAfter}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
    </>
  );
}
