import { create } from 'zustand'

type CashbackCheckoutState = {
  spend: number
  setSpend: (spend: number) => void
  clearSpend: () => void
}

export const useCashbackCheckout = create<CashbackCheckoutState>((set) => ({
  spend: 0,
  setSpend: (spend) => set({ spend: Math.max(0, Math.floor(spend) || 0) }),
  clearSpend: () => set({ spend: 0 }),
}))
