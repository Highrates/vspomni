'use client'

import { useUserStore } from '@/stores/useUser'
import { getAccountEmail } from '@/lib/auth/accountEmail'
import React, { useEffect } from 'react'
import Link from 'next/link'

const OrderForm = () => {
  const { user, setUser, fetchUser } = useUserStore()
  const accountEmail = getAccountEmail()
  const isGuest = !accountEmail

  useEffect(() => {
    if (!isGuest) fetchUser()
  }, [fetchUser, isGuest])

  useEffect(() => {
    if (!accountEmail) return
    const current = useUserStore.getState().user
    if (current.email !== accountEmail) {
      setUser({ ...current, email: accountEmail })
    }
  }, [accountEmail, setUser])

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.name === 'email' && !isGuest) return
    setUser({ ...user, [e.target.name]: e.target.value })
  }

  const fieldClass =
    'checkout-input h-12 w-full min-w-0 rounded-xl border border-black/10 bg-[#FAFAFA] px-4 text-base font-medium outline-none transition focus:border-black/30'

  return (
    <section className="select-none min-w-0">
      <h2 className="mb-3 text-lg font-semibold leading-tight sm:mb-4 sm:text-2xl md:text-[28px]">
        Контакты
      </h2>
      <div className="min-w-0">
        <div className="mb-3 flex min-w-0 flex-col gap-3 sm:mb-4 sm:flex-row sm:gap-4">
          <div className="w-full min-w-0 sm:w-1/2">
            <label className="mb-1.5 block text-[13px] font-medium text-black/40 sm:text-sm">
              Имя
            </label>
            <input
              type="text"
              name="name"
              autoComplete="given-name"
              className={fieldClass}
              value={user.name}
              onChange={handleChange}
            />
          </div>

          <div className="w-full min-w-0 sm:w-1/2">
            <label className="mb-1.5 block text-[13px] font-medium text-black/40 sm:text-sm">
              Фамилия
            </label>
            <input
              type="text"
              name="familyName"
              autoComplete="family-name"
              className={fieldClass}
              value={user.familyName}
              onChange={handleChange}
            />
          </div>
        </div>

        <div className="mb-2 min-w-0 sm:mb-3">
          <label className="mb-1.5 block text-[13px] font-medium text-black/40 sm:text-sm">
            Email
          </label>
          <input
            type="email"
            name="email"
            autoComplete="email"
            inputMode="email"
            readOnly={!isGuest}
            required={isGuest}
            className={`${fieldClass} ${
              isGuest
                ? 'bg-[#FAFAFA] text-black'
                : 'cursor-not-allowed bg-[#F0F0F0] text-black/60'
            }`}
            value={isGuest ? user.email : accountEmail || user.email}
            onChange={handleChange}
            placeholder={isGuest ? 'example@mail.com' : undefined}
          />
        </div>
        <p className="text-[12px] leading-snug text-black/35 sm:text-xs">
          {isGuest ? (
            <>
              Укажите email для чека и статуса заказа. Можно{' '}
              <Link
                href="/login?next=/checkout"
                className="text-blue-600 hover:underline"
              >
                войти
              </Link>
              , чтобы сохранить заказы в профиле.
            </>
          ) : (
            <>
              Email берётся из вашего аккаунта — заказ будет привязан к нему.
              Имя и фамилию подставляем из адреса доставки, их можно поправить.
            </>
          )}
        </p>
      </div>
    </section>
  )
}

export default OrderForm
