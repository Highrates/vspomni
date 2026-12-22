'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Sparkles } from 'lucide-react'
import { fetchCashbackMe } from '@/api/cashbackApi'
import { useAuthStore } from '@/stores/useAuth'

export function CashbackHeaderBadge({ overlay = false }: { overlay?: boolean }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const [balance, setBalance] = useState<number | null>(null)

  useEffect(() => {
    if (!isAuthenticated) {
      setBalance(null)
      return
    }
    let cancelled = false
    void fetchCashbackMe()
      .then((me) => {
        if (!cancelled) setBalance(me.balance)
      })
      .catch(() => {
        if (!cancelled) setBalance(null)
      })
    return () => {
      cancelled = true
    }
  }, [isAuthenticated])

  if (!isAuthenticated || balance == null) return null

  return (
    <Link
      href="/profile/cashback"
      aria-label={`Кэшбэк: ${balance} баллов`}
      className={`inline-flex h-8 items-center gap-1.5 rounded-full px-2 pr-2.5 text-[12px] font-semibold tabular-nums shadow-[0_4px_14px_rgba(124,58,237,0.28)] transition hover:brightness-105 ${
        overlay
          ? 'bg-white/15 text-white ring-1 ring-white/30'
          : 'bg-white text-[#5B21B6] ring-1 ring-[#DDD6FE]'
      }`}
    >
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[linear-gradient(135deg,#7C3AED_0%,#A78BFA_48%,#C4B5FD_100%)] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.45)]">
        <Sparkles size={13} strokeWidth={2.2} />
      </span>
      <span>{balance}</span>
    </Link>
  )
}
