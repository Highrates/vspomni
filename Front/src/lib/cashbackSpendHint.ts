/** Подсказка лимита списания. Источник истины — создание заказа на сервере. */
export function computeCashbackMaxSpendHint(opts: {
  balance: number
  payable: number
  maxSpendPercent: number
  minCardAmountRub: number
}): number {
  const payable = Math.max(0, Math.floor(opts.payable))
  const minCard = Math.max(1, Math.floor(opts.minCardAmountRub))
  if (payable <= minCard) return 0
  const percent = Math.max(0, Math.min(100, Math.floor(opts.maxSpendPercent)))
  const byPercent = Math.floor((payable * percent) / 100)
  const byCard = payable - minCard
  return Math.max(0, Math.min(Math.floor(opts.balance), byPercent, byCard))
}
