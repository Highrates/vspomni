'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { ChevronDown, Sparkles } from 'lucide-react'
import { fetchCashbackMe, fetchCashbackSettings } from '@/api/cashbackApi'
import { computeCashbackMaxSpendHint } from '@/lib/cashbackSpendHint'
import { useAuthStore } from '@/stores/useAuth'
import { useCartStore } from '@/stores/useCart'
import { useCashbackCheckout } from '@/stores/useCashback'
import { cartSubtotal } from '@/lib/promo'
import { formatCurrency } from '@/lib/functions'

function pointsWord(value: number) {
  const n = Math.abs(Math.floor(value))
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return 'балл'
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'балла'
  return 'баллов'
}

function CashbackEarnHighlight({ points }: { points: number }) {
  return (
    <div className="rounded-2xl border border-[#DDD6FE] bg-[linear-gradient(135deg,#F5F3FF_0%,#EDE9FE_48%,#FDF4FF_100%)] px-4 py-3 shadow-[0_10px_28px_rgba(124,58,237,0.12)]">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#7C3AED_0%,#A78BFA_50%,#C4B5FD_100%)] text-white shadow-[0_8px_18px_rgba(124,58,237,0.35)]">
          <Sparkles size={20} strokeWidth={2.1} />
        </span>
        <div className="min-w-0">
          <p className="text-sm text-[#6D28D9]">За этот заказ получите</p>
          <p className="text-[22px] font-semibold leading-tight text-[#4C1D95] sm:text-2xl">
            {formatCurrency(points)} {pointsWord(points)}
          </p>
          <p className="mt-0.5 text-sm text-[#6D28D9]/80">после доставки</p>
        </div>
      </div>
    </div>
  )
}

export function CashbackSpendBlock() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const items = useCartStore((s) => s.items)
  const promoItemsDiscount = useCartStore((s) => s.promoItemsDiscount)
  const shippingPrice = useCartStore((s) => s.shippingPrice)
  const appliedPromoCode = useCartStore((s) => s.appliedPromoCode)
  const spend = useCashbackCheckout((s) => s.spend)
  const setSpend = useCashbackCheckout((s) => s.setSpend)
  const clearSpend = useCashbackCheckout((s) => s.clearSpend)

  const [enabled, setEnabled] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [balance, setBalance] = useState(0)
  const [held, setHeld] = useState(0)
  const [maxSpend, setMaxSpend] = useState(0)
  const [earnPercent, setEarnPercent] = useState(20)
  const [minCardAmountRub, setMinCardAmountRub] = useState(1)
  const [error, setError] = useState<string | null>(null)
  const [detailsOpen, setDetailsOpen] = useState(false)

  const goods = Math.max(0, Math.round(cartSubtotal(items) - promoItemsDiscount))
  const payable = goods + Math.max(0, Math.round(shippingPrice))
  const spendRef = useRef(spend)
  spendRef.current = spend

  useEffect(() => {
    if (appliedPromoCode || !enabled) {
      clearSpend()
    }
  }, [appliedPromoCode, enabled, clearSpend])

  useEffect(() => {
    if (!enabled) return
    if (spend > maxSpend) setSpend(maxSpend)
  }, [enabled, spend, maxSpend, setSpend])

  useEffect(() => {
    let cancelled = false
    if (!isAuthenticated) {
      clearSpend()
      setBalance(0)
      setHeld(0)
      setMaxSpend(0)
      void fetchCashbackSettings()
        .then((settings) => {
          if (cancelled) return
          setEnabled(settings.enabled)
          setEarnPercent(settings.earnPercent)
          setMinCardAmountRub(settings.minCardAmountRub)
          setLoaded(true)
          setError(null)
        })
        .catch(() => {
          if (!cancelled) {
            setEnabled(false)
            setLoaded(true)
          }
        })
      return () => {
        cancelled = true
      }
    }
    void fetchCashbackMe()
      .then((me) => {
        if (cancelled) return
        const nextMax = computeCashbackMaxSpendHint({
          balance: me.balance,
          payable,
          maxSpendPercent: me.maxSpendPercent,
          minCardAmountRub: me.minCardAmountRub,
        })
        setEnabled(me.enabled)
        setLoaded(true)
        setBalance(me.balance)
        setHeld(me.held)
        setMaxSpend(nextMax)
        setEarnPercent(me.earnPercent)
        setMinCardAmountRub(me.minCardAmountRub)
        setError(null)
        if (!me.enabled) setSpend(0)
        else if (spendRef.current > nextMax) setSpend(nextMax)
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Не удалось загрузить баллы')
      })
    return () => {
      cancelled = true
    }
  }, [isAuthenticated, payable, goods, setSpend, clearSpend])

  const estimatedEarn = Math.floor(
    (Math.min(goods, Math.max(0, payable - (isAuthenticated ? spend : 0))) * earnPercent) / 100,
  )

  if (!isAuthenticated) {
    if (!loaded || !enabled) return null
    return (
      <div className="mt-4 mb-5 space-y-3 sm:mb-6">
        <CashbackEarnHighlight points={estimatedEarn} />
        <p className="text-sm leading-snug text-black/55">
          <Link
            href="/login?next=/checkout"
            className="font-semibold text-[#5B21B6] underline underline-offset-2 hover:text-[#4C1D95]"
          >
            Войдите
          </Link>
          , чтобы баллы пришли на ваш счёт и их можно было потратить.
        </p>
      </div>
    )
  }

  if (!loaded && !error) return null

  if (!enabled) {
    if (balance < 1 && held < 1) return error ? <p className="mt-2 mb-5 text-sm text-red-600 sm:mb-6">{error}</p> : null
    return (
      <div className="mt-3 mb-5 min-w-0 sm:mt-4 sm:mb-6">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[15px] font-semibold sm:text-xl">Кэшбэк</p>
          <p className="text-sm text-black/55">{balance} баллов</p>
        </div>
        <p className="mt-2 text-sm text-black/50">
          Программа выключена. Баллы сохранены, списание закрыто.
        </p>
        {held > 0 ? (
          <p className="mt-1 text-sm text-black/50">В резерве: {held}</p>
        ) : null}
        {error ? <p className="mt-2 text-sm text-red-600">{error}</p> : null}
      </div>
    )
  }

  return (
    <div className="mt-3 mb-5 min-w-0 space-y-3 sm:mt-4 sm:mb-6">
      <CashbackEarnHighlight points={estimatedEarn} />
      <div className="flex items-center justify-between gap-3">
        <p className="text-[15px] font-semibold sm:text-xl">Кэшбэк</p>
        <p className="text-sm text-black/55">{balance} баллов</p>
      </div>
      {appliedPromoCode ? (
        <p className="text-sm text-black/50">
          Списать баллы нельзя вместе с промокодом. Кэшбэк на заказ с промокодом всё равно копится с суммы товаров после скидки.
        </p>
      ) : (
        <div className="mt-2 flex h-12 items-center gap-2">
          <input
            type="number"
            min={0}
            max={maxSpend}
            value={spend || ''}
            placeholder={`До ${maxSpend}`}
            className="checkout-input h-12 w-full min-w-0 rounded-xl border border-black/10 bg-white px-4 text-base font-medium outline-none focus:border-black/30"
            onChange={(e) => {
              const next = Math.max(0, Math.min(maxSpend, Math.floor(Number(e.target.value) || 0)))
              setSpend(next)
            }}
          />
          <button
            type="button"
            className="h-12 shrink-0 rounded-xl bg-black px-3 text-sm font-medium text-white disabled:bg-[#A3A3A3]"
            disabled={maxSpend < 1}
            onClick={() => setSpend(spend > 0 ? 0 : maxSpend)}
          >
            {spend > 0 ? 'Сбросить' : 'Макс.'}
          </button>
        </div>
      )}
      {!appliedPromoCode ? (
        <p className="text-sm text-black/50">
          {spend > 0
            ? `Спишем ${formatCurrency(spend)} баллов.`
            : `Можно списать до ${maxSpend} баллов.`}
        </p>
      ) : null}
      <button
        type="button"
        className="mt-2 inline-flex items-center gap-1 text-sm text-black/50 hover:text-black"
        aria-expanded={detailsOpen}
        onClick={() => setDetailsOpen((open) => !open)}
      >
        Подробнее о кэшбэке
        <ChevronDown
          size={16}
          strokeWidth={1.8}
          className={`transition-transform ${detailsOpen ? 'rotate-180' : ''}`}
        />
      </button>
      {detailsOpen ? (
        <div className="mt-2 space-y-2 text-sm text-black/50">
          <p>
            Картой останется не меньше {minCardAmountRub} ₽. Списание уменьшает будущее начисление.
          </p>
          <p>
            Списать баллы нельзя вместе с оплатой подарочным сертификатом. Кэшбэк начисляется только на товары, оплаченные деньгами.
          </p>
          <p>Сгоревшие баллы при отмене и возврате заказа не возвращаются.</p>
          <Link href="/article/cashback" className="inline-block underline underline-offset-2">
            Правила программы
          </Link>
        </div>
      ) : null}
      {error ? <p className="mt-2 text-sm text-red-600">{error}</p> : null}
    </div>
  )
}
