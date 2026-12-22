'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Sparkles } from 'lucide-react'
import {
  fetchCashbackLedger,
  fetchCashbackMe,
  type CashbackMe,
} from '@/api/cashbackApi'

const KIND_LABEL: Record<string, string> = {
  ACCRUAL: 'Начисление',
  HOLD: 'Резерв',
  CAPTURE: 'Списание',
  RELEASE: 'Возврат резерва',
  REFUND_SPEND: 'Возврат баллов',
  CLAWBACK: 'Списание начисления',
  EXPIRE: 'Сгорание',
  ADJUST: 'Корректировка',
}

export function CashbackProfileCard() {
  const [data, setData] = useState<CashbackMe | null>(null)
  const [ledger, setLedger] = useState<CashbackMe['ledger']>([])
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    void fetchCashbackMe()
      .then((row) => {
        setData(row)
        setLedger(row.ledger)
        setPage(row.ledgerPage || 1)
        setHasMore(Boolean(row.ledgerHasMore))
        setError(null)
      })
      .catch((e) => {
        setData(null)
        setError(e instanceof Error ? e.message : 'Не удалось загрузить кэшбэк')
      })
      .finally(() => setLoading(false))
  }, [])

  async function loadMore() {
    if (loadingMore || !hasMore) return
    setLoadingMore(true)
    try {
      const next = await fetchCashbackLedger(page + 1, data?.ledgerLimit || 40)
      setLedger((prev) => {
        const seen = new Set(prev.map((row) => row.id))
        return [...prev, ...next.ledger.filter((row) => !seen.has(row.id))]
      })
      setPage(next.ledgerPage)
      setHasMore(next.ledgerHasMore)
    } catch {
      /* keep current history */
    } finally {
      setLoadingMore(false)
    }
  }

  if (loading) {
    return <p className="text-black/40">Загрузка кэшбэка...</p>
  }

  if (error || !data) {
    return <p className="text-red-600">{error || 'Не удалось загрузить кэшбэк'}</p>
  }

  const history = ledger.filter((row) => row.amount !== 0)

  return (
    <div>
      <h1 className="mb-6 text-2xl font-semibold text-black sm:mb-8 sm:text-3xl">Кэшбэк</h1>

      <section className="overflow-hidden rounded-2xl border border-[#DDD6FE] bg-[linear-gradient(135deg,#F5F3FF_0%,#EDE9FE_48%,#FDF4FF_100%)] p-4 shadow-[0_10px_28px_rgba(124,58,237,0.12)] sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#7C3AED_0%,#A78BFA_50%,#C4B5FD_100%)] text-white shadow-[0_8px_18px_rgba(124,58,237,0.35)]">
              <Sparkles size={20} strokeWidth={2.1} />
            </span>
            <div>
              <p className="text-sm text-[#6D28D9]/80">Доступно</p>
              <p className="text-3xl font-semibold tabular-nums text-[#4C1D95]">
                {data.balance}
              </p>
            </div>
          </div>
          <p className="text-sm text-[#6D28D9]/80">
            {data.enabled
              ? `${data.earnPercent}% с оплаченных товаров после доставки`
              : 'Программа выключена. Баллы сохранены, списание закрыто.'}
          </p>
        </div>
        {data.held > 0 ? (
          <p className="mt-3 text-sm text-[#6D28D9]/80">В резерве: {data.held}</p>
        ) : null}
        {data.soonestExpiresAt ? (
          <p className="mt-1 text-sm text-[#6D28D9]/80">
            Ближайшее сгорание:{' '}
            {new Date(data.soonestExpiresAt).toLocaleDateString('ru-RU')}
          </p>
        ) : null}
      </section>

      <section className="mt-6 rounded-2xl border border-black/10 p-4 sm:p-6">
        <h2 className="text-lg font-semibold">Как потратить баллы</h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-black/65">
          <li>Списать баллы можно на оформлении заказа, до оплаты.</li>
          <li>Можно потратить часть баланса: любую сумму от 1 до доступного максимума.</li>
          <li>
            Сейчас можно списать не больше {data.maxSpendPercent}% суммы заказа, картой
            остаётся не меньше {data.minCardAmountRub} ₽. 1 балл = 1 ₽.
          </li>
          <li>Списание нельзя совмещать с промокодом или подарочным сертификатом.</li>
          <li>Списание уменьшает будущее начисление с этого заказа.</li>
        </ul>
        <Link
          href="/article/cashback"
          className="mt-3 inline-block text-sm underline underline-offset-2"
        >
          Правила программы
        </Link>
      </section>

      <section className="mt-6">
        <h2 className="text-lg font-semibold">История</h2>
        {history.length > 0 ? (
          <ul className="mt-4 space-y-2 text-sm">
            {history.map((row) => (
              <li key={row.id} className="flex justify-between gap-3">
                <span className="text-black/60">
                  {KIND_LABEL[row.kind] ?? row.kind}
                  {row.note ? ` · ${row.note}` : ''}
                </span>
                <span className="shrink-0 font-medium">
                  {row.amount > 0 ? '+' : ''}
                  {row.amount}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-black/40">Пока нет операций по баллам</p>
        )}
        {hasMore ? (
          <button
            type="button"
            className="mt-4 text-sm underline underline-offset-2 disabled:text-black/40"
            disabled={loadingMore}
            onClick={() => void loadMore()}
          >
            {loadingMore ? 'Загрузка…' : 'Показать ещё'}
          </button>
        ) : null}
      </section>
    </div>
  )
}
