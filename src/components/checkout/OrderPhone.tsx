'use client'

import React, { useState, useEffect } from 'react'
import PhoneInput from '../ui/PhoneInput'
import { useUserStore } from '@/stores/useUser'
import { formatPhoneInputValue } from '@/lib/ruPhone'

const OrderPhone = () => {
  const { user, setUser } = useUserStore()
  const [phone, setPhone] = useState<string>(user.phone || '')

  // Подтягиваем телефон из профиля при загрузке
  useEffect(() => {
    if (user.phone) {
      setPhone(formatPhoneInputValue(user.phone))
    }
  }, [user.phone])

  const handlePhoneChange = (value: string) => {
    setPhone(value)
    // Обновляем телефон в сторе пользователя
    setUser({ ...user, phone: value })
  }
  
  return (
    <>
      <div className="min-w-0">
        <PhoneInput
          onChange={(value) => handlePhoneChange(value)}
          value={phone}
          placeholder="+7 (900) 000-00-00"
          labelClassName="mb-1.5 block text-[13px] font-medium text-black/40 sm:text-sm"
          inputClassName="checkout-input h-12 w-full min-w-0 rounded-xl border border-black/10 bg-[#FAFAFA] px-4 text-base font-medium outline-none transition focus:border-black/30"
        />
      </div>
    </>
  )
}

export default OrderPhone
