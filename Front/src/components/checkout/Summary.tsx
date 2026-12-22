'use client'

import { formatCurrency } from '@/lib/functions'

type SummaryProps = {
  total: number
  subtotal: number
  itemsDiscount: number
  /** Описание применённого промокода, пустая строка — промокода нет */
  promoLabel: string
  totalItems: number
  shipping: number
  shippingLoading: boolean
  /** null / неизвестно — показываем как СДЭК (старые адреса без метки) */
  shippingCarrier?: 'cdek' | 'yandex' | 'ozon' | null
  cashbackSpend?: number
}

export const Summary = ({
  total,
  subtotal,
  itemsDiscount,
  promoLabel,
  totalItems,
  shipping,
  shippingLoading,
  shippingCarrier = null,
  cashbackSpend = 0,
}: SummaryProps) => {
  const deliveryLabel =
    shippingCarrier === 'yandex'
      ? 'Доставка Яндекс:'
      : shippingCarrier === 'ozon'
        ? 'Доставка Ozon:'
        : 'Доставка СДЭК:'

  return (
    <div className="min-w-0">
      {/* Сумма без учёта скидок */}
      <div className="mb-2 flex min-w-0 justify-between gap-3 text-[15px] font-semibold sm:mb-3 sm:text-xl">
        <span className="min-w-0 break-words">
          Сумма • {totalItems}{' '}
          {totalItems === 1 ? 'товар' : totalItems < 5 ? 'товара' : 'товаров'}
        </span>
        <span className="shrink-0 font-semibold">
          {formatCurrency(subtotal)} ₽
        </span>
      </div>

      {/* Блок скидок / промокода */}
      {promoLabel && itemsDiscount > 0 && (
        <div className="space-y-1.5 mb-3">
          <div className="flex justify-between gap-3 text-[15px] font-medium text-gray-600 min-w-0">
            <span className="min-w-0 break-words">Скидка ({promoLabel})</span>
            <span className="shrink-0 text-red">
              −{formatCurrency(itemsDiscount)} ₽
            </span>
          </div>
        </div>
      )}

      {/* Доставка */}
      <div className="mb-2 flex min-w-0 justify-between gap-3 text-[15px] font-medium text-gray-600 sm:mb-3">
        <span className="min-w-0">{deliveryLabel}</span>
        <span className="shrink-0 text-right">
          {shippingLoading
            ? 'Рассчитывается...'
            : shipping > 0
              ? `${formatCurrency(shipping)} ₽`
              : 'Не рассчитана'}
        </span>
      </div>

      {cashbackSpend > 0 ? (
        <div className="mb-2 flex min-w-0 justify-between gap-3 text-[15px] font-medium text-gray-600 sm:mb-3">
          <span className="min-w-0">Кэшбэк</span>
          <span className="shrink-0 text-red">−{formatCurrency(cashbackSpend)} ₽</span>
        </div>
      ) : null}

      {/* Итоговая сумма к оплате */}
      <div className="mt-1 flex min-w-0 items-baseline justify-between gap-3 sm:mt-2">
        <span className="text-lg font-semibold">Итого</span>
        <span className="shrink-0 text-xl sm:text-2xl font-semibold">
          {formatCurrency(Math.max(0, total - cashbackSpend))} ₽
        </span>
      </div>
    </div>
  )
}
