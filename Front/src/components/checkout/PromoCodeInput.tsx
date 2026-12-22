'use client'

import { useState } from 'react'
import { usePromoCode } from '@/lib/checkout/usePromoCode'

export const PromoCodeInput = () => {
  const [expandedByUser, setIsExpanded] = useState<boolean | null>(null)
  const {
    promoCode,
    setPromoCode,
    isLoading,
    error,
    appliedPromoCode,
    appliedText,
    apply,
    remove,
  } = usePromoCode()

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !isLoading && promoCode.trim()) {
      e.preventDefault()
      void apply()
    }
  }

  const isExpanded = expandedByUser ?? Boolean(appliedPromoCode || error)

  const appliedBlock = (
    <div className="mt-3 flex items-center justify-between rounded-xl border border-green-200 bg-green-50 p-3">
      <div>
        <p className="text-sm font-medium text-green-800">
          Промокод применён
        </p>
        <p className="text-xs text-green-600 mt-1">{appliedText}</p>
      </div>
      <button
        className="text-red-600 hover:text-red-800 font-medium text-sm disabled:opacity-50"
        onClick={remove}
        disabled={isLoading}
      >
        Удалить
      </button>
    </div>
  )

  return (
    <div className="mb-3 mt-3 min-w-0 overflow-x-clip sm:mb-6 sm:mt-6">
      <div
        className="flex min-h-11 w-full min-w-0 cursor-pointer items-center justify-between gap-3"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <label className="min-w-0 flex-1 cursor-pointer text-[15px] font-semibold leading-snug text-black sm:text-xl">
          Добавить промокод
        </label>
        <button
          type="button"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-black/10 transition-colors hover:bg-black/[0.04]"
          onClick={(e) => {
            e.stopPropagation()
            setIsExpanded(!isExpanded)
          }}
          aria-label={isExpanded ? 'Свернуть' : 'Развернуть'}
        >
          <span className="text-2xl leading-none">
            {isExpanded ? '−' : '+'}
          </span>
        </button>
      </div>

      {appliedPromoCode && !isExpanded && appliedBlock}

      {isExpanded && (
        <>
          {appliedPromoCode ? (
            appliedBlock
          ) : (
            <div className="mt-2 flex h-12 items-center gap-2">
              <input
                type="text"
                name="promoCode"
                placeholder="Введите код"
                autoComplete="off"
                autoCapitalize="characters"
                className="checkout-input h-12 w-full min-w-0 rounded-xl border border-black/10 bg-[#FAFAFA] px-4 text-base font-medium outline-none focus:border-black/30"
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={isLoading}
              />
              <button
                className={`${
                  !promoCode.trim() || isLoading
                    ? 'bg-[#A3A3A3] cursor-not-allowed'
                    : 'bg-black hover:bg-gray-800'
                } flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-white`}
                disabled={!promoCode.trim() || isLoading}
                onClick={() => void apply()}
              >
                {isLoading ? <span className="animate-spin">⟳</span> : '✓'}
              </button>
            </div>
          )}

          {error && <p className="text-red-600 text-sm mt-2">{error}</p>}
        </>
      )}
    </div>
  )
}
