'use client'

import type { OrderStatusCode } from '@/lib/order/types'

export function estimateOrderCashbackEarn(opts: {
  subtotal: number
  discount: number
  total: number
  refundedAmount?: number
  earnPercent: number
}): number {
  const goods = Math.max(0, Math.floor(opts.subtotal) - Math.floor(opts.discount))
  const card = Math.max(
    0,
    Math.floor(opts.total) - Math.max(0, Math.floor(opts.refundedAmount ?? 0)),
  )
  const base = Math.min(goods, card)
  return Math.floor((base * Math.max(0, Math.floor(opts.earnPercent))) / 100)
}

export function cashbackOrderHintText(opts: {
  statusCode: OrderStatusCode
  cashbackSpend?: number
  cashbackEarned?: number
  cashbackEarnPercent?: number | null
  giftPurchase?: boolean
  subtotal: number
  discount: number
  total: number
  refundedAmount?: number
}): string | null {
  const spent = Math.max(0, Math.floor(opts.cashbackSpend ?? 0))
  const earned = Math.max(0, Math.floor(opts.cashbackEarned ?? 0))
  const closed = opts.statusCode === 'canceled' || opts.statusCode === 'refunded'
  const giftPurchase = Boolean(opts.giftPurchase)
  const ready = giftPurchase
    ? opts.statusCode !== 'awaiting_payment'
    : opts.statusCode === 'delivered'

  if (closed) {
    if (earned > 0) return `Кэшбэк по заказу: начислено ${earned}`
    if (spent > 0) return `Списано ${spent} баллов`
    return null
  }

  if (earned > 0) {
    return spent > 0
      ? `Списано ${spent} баллов · начислено ${earned}`
      : `Начислено ${earned} баллов`
  }

  const percent = opts.cashbackEarnPercent
  if (percent == null || percent <= 0) {
    return spent > 0 ? `Списано ${spent} баллов` : null
  }

  const pending = estimateOrderCashbackEarn({
    subtotal: opts.subtotal,
    discount: opts.discount,
    total: opts.total,
    refundedAmount: opts.refundedAmount,
    earnPercent: percent,
  })
  if (pending < 1 && spent < 1) return null

  const pendingText =
    pending > 0
      ? ready
        ? `Начислим ${pending} баллов`
        : giftPurchase
          ? `После оплаты начислим ${pending} баллов`
          : `После доставки начислим ${pending} баллов`
      : null

  if (spent > 0 && pendingText) {
    return `Списано ${spent} баллов · ${pendingText.slice(0, 1).toLowerCase()}${pendingText.slice(1)}`
  }
  if (spent > 0) return `Списано ${spent} баллов`
  return pendingText
}

export function CashbackOrderHint(props: {
  statusCode: OrderStatusCode
  cashbackSpend?: number
  cashbackEarned?: number
  cashbackEarnPercent?: number | null
  giftPurchase?: boolean
  subtotal: number
  discount: number
  total: number
  refundedAmount?: number
  className?: string
}) {
  const text = cashbackOrderHintText(props)
  if (!text) return null
  return <p className={props.className ?? 'text-sm text-black/55'}>{text}</p>
}
