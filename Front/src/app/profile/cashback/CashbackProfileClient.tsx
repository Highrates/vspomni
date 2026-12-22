'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { ProfileFrame } from '@/components/profile/ProfileFrame'
import { CashbackProfileCard } from '@/components/profile/CashbackProfileCard'
import { useAuthStore } from '@/stores/useAuth'

export default function CashbackProfileClient() {
  const router = useRouter()

  useEffect(() => {
    let cancelled = false
    void useAuthStore
      .getState()
      .checkAuth()
      .finally(() => {
        if (!cancelled && !useAuthStore.getState().isAuthenticated) {
          router.push('/login?next=/profile/cashback')
        }
      })
    return () => {
      cancelled = true
    }
  }, [router])

  return (
    <ProfileFrame active="cashback">
      <CashbackProfileCard />
    </ProfileFrame>
  )
}
