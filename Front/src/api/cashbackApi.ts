import { apiJson } from '@/api/apiClient'

export type CashbackPublicSettings = {
  enabled: boolean
  earnPercent: number
  maxSpendPercent: number
  minCardAmountRub: number
  expireDays: number
}

export type CashbackMe = CashbackPublicSettings & {
  balance: number
  held: number
  soonestExpiresAt: string | null
  lots: Array<{
    id: string
    remaining: number
    amount: number
    expiresAt: string | null
    createdAt: string
  }>
  ledger: Array<{
    id: string
    kind: string
    amount: number
    balanceAfter: number
    orderId: string | null
    note: string | null
    createdAt: string
  }>
  ledgerTotal: number
  ledgerPage: number
  ledgerLimit: number
  ledgerHasMore: boolean
}

export type CashbackLedgerPage = {
  ledger: CashbackMe['ledger']
  ledgerTotal: number
  ledgerPage: number
  ledgerLimit: number
  ledgerHasMore: boolean
}

export type CashbackQuote = {
  enabled: boolean
  balance: number
  held: number
  maxSpend: number
  earnPercent: number
  maxSpendPercent: number
  minCardAmountRub: number
  estimatedEarn: number
}

export function fetchCashbackSettings() {
  return apiJson<CashbackPublicSettings>('/cashback/settings', 'GET', undefined, {
    skipAuth: true,
  })
}

export function fetchCashbackMe() {
  return apiJson<CashbackMe>('/cashback/me', 'GET')
}

export function fetchCashbackLedger(page = 1, limit = 40) {
  const q = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  })
  return apiJson<CashbackLedgerPage>(`/cashback/me/ledger?${q}`, 'GET')
}

/** Подсказка по сумме с клиента. Создание заказа этот ответ не использует. */
export function quoteCashback(payable: number, goodsAmount?: number) {
  return apiJson<CashbackQuote>('/cashback/quote', 'POST', {
    payable,
    goodsAmount,
  })
}
