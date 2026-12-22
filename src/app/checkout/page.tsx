'use client'

import OrderForm from '@/components/checkout/OrderForm'
import OrderSummary from '@/components/checkout/OrderSummary'
import OrderDelivery from '@/components/checkout/OrderDelivery'
import OrderPhone from '@/components/checkout/OrderPhone'
import PaymentBlock from '@/components/checkout/PaymentBlock'
import BackButton from '@/components/checkout/BackButton'
import { CashbackHeaderBadge } from '@/components/cashback/CashbackHeaderBadge'
import { useEffect, useState } from 'react'
import { useAuthStore } from '@/stores/useAuth'
import { useCartNestSync } from '@/lib/cart/useCartNestSync'
import Link from 'next/link'

const CheckoutPage = () => {
  const { isAuthenticated, checkAuth } = useAuthStore()
  const [authReady, setAuthReady] = useState(false)
  // Guest и авторизованный — sync корзины с Nest
  useCartNestSync(authReady)

  useEffect(() => {
    let active = true
    void checkAuth().finally(() => {
      if (active) setAuthReady(true)
    })
    return () => {
      active = false
    }
  }, [checkAuth])

  useEffect(() => {
    const prevHtml = document.documentElement.style.overflowX
    const prevBody = document.body.style.overflowX
    document.documentElement.style.overflowX = 'clip'
    document.body.style.overflowX = 'clip'
    return () => {
      document.documentElement.style.overflowX = prevHtml
      document.body.style.overflowX = prevBody
    }
  }, [])

  if (!authReady) {
    return (
      <div className="py-10 text-black/40 sm:py-12">Загрузка...</div>
    )
  }

  return (
    <div className="w-full min-w-0 overflow-x-clip overscroll-x-none touch-pan-y pb-8 pt-3 sm:pb-12 sm:pt-6 lg:pt-8">
      <div className="relative mb-4 flex min-h-11 items-center overflow-visible pr-4 sm:mb-5 lg:gap-4">
        <div className="absolute left-0 top-1/2 -translate-y-1/2 lg:static lg:translate-y-0">
          <BackButton />
        </div>
        <div className="absolute right-4 top-1/2 -translate-y-1/2 overflow-visible">
          <CashbackHeaderBadge />
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-4 lg:flex-row-reverse lg:gap-8">
        <div className="w-full min-w-0 lg:sticky lg:top-6 lg:h-fit lg:w-1/2">
          <div className="min-w-0 overflow-x-clip rounded-[16px] bg-[#FAFAFA] p-3 sm:rounded-2xl sm:p-6 lg:p-8">
            <OrderSummary />
          </div>
        </div>

        <div className="w-full min-w-0 lg:w-1/2">
          <div className="min-w-0 space-y-4 overflow-x-clip rounded-[16px] border border-black/8 bg-white p-3 shadow-[0_1px_0_rgba(0,0,0,0.03)] sm:space-y-6 sm:rounded-2xl sm:p-6 sm:shadow-md lg:p-8">
            <OrderForm />
            <OrderDelivery />
            <OrderPhone />
            <PaymentBlock />
          </div>
        </div>
      </div>

      {!isAuthenticated ? (
        <p className="mt-5 px-3 text-center text-[13px] leading-snug text-black/50 sm:mt-6 sm:px-6 sm:text-sm lg:px-8">
          Оформление без аккаунта. Уже есть профиль?{' '}
          <Link
            href="/login?next=/checkout"
            className="font-medium text-blue-600 hover:text-blue-700"
          >
            Войти
          </Link>
        </p>
      ) : null}
    </div>
  )
}

export default CheckoutPage
