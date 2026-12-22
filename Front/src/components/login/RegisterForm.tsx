'use client'

import { FormEvent, useState } from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { toast } from 'react-toastify'
import { Loader2 } from 'lucide-react'
import PhoneInput from '@/components/ui/PhoneInput'
import YandexIdLoginButton from '@/components/login/YandexIdLoginButton'
import { isValidRuPhone } from '@/lib/ruPhone'
import { signUpService } from '@/api/authApi'
import { firstPasswordError } from '@/lib/auth/passwordPolicy'

type TPropss = {
  onVerify: (email: string) => void
  onLogin: () => void
}

const RegisterForm = ({ onVerify, onLogin }: TPropss) => {
  const [email, setEmail] = useState<string>('')
  const [password, setPassword] = useState<string>('')
  const [firstName, setFirstName] = useState<string>('')
  const [lastName, setLastName] = useState<string>('')
  const [phone, setPhone] = useState<string>('+7')
  const [checked, setChecked] = useState<boolean>(false)
  const [submitting, setSubmitting] = useState(false)

  const router = useRouter()

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (submitting) return
    if (checked && email.length > 5 && password.length > 3) {
      if (phone.trim() && !isValidRuPhone(phone)) {
        toast.error('Введите полный номер в формате +7 (900) 000-00-00')
        return
      }
      const passwordError = firstPasswordError(password)
      if (passwordError) {
        toast.error(passwordError)
        return
      }
      setSubmitting(true)
      try {
        // Nest: POST /auth/register/start → OTP на email (пароль держим в памяти вкладки до complete)
        const result = await signUpService(email, password)

        if (!result.otpSent) {
          // Email занят / лимит — Nest отвечает нейтрально (без user enumeration)
          toast.info(result.message)
          setSubmitting(false)
          return
        }

        toast.success('Введите код из письма, чтобы завершить регистрацию.')

        // Имя/телефон применим к профилю после register/complete (см. VerifyForm)
        if (phone) {
          localStorage.setItem('registration_phone', phone)
        } else {
          localStorage.removeItem('registration_phone')
        }
        const profile = { firstName: firstName.trim(), lastName: lastName.trim() }
        if (profile.firstName || profile.lastName) {
          sessionStorage.setItem('registration_profile', JSON.stringify(profile))
        } else {
          sessionStorage.removeItem('registration_profile')
        }

        onVerify(email)
      } catch (error: any) {
        console.error('Signup error:', error)
        // Переводим сообщения об ошибках на русский
        let errorMessage = error.message || 'Ошибка регистрации'
        if (errorMessage.includes('too short')) {
          errorMessage = 'Пароль слишком короткий. Он должен содержать не менее 8 символов.'
        } else if (errorMessage.includes('SignUp failed:')) {
          errorMessage = errorMessage.replace('SignUp failed:', 'Ошибка регистрации:')
        }
        toast.error(errorMessage)
        setSubmitting(false)
      }
    }
  }

  return (
    <div className="space-y-8">
      <button
        type="button"
        onClick={() => router.back()}
        className="flex items-center gap-2 mb-4 text-gray-600 hover:text-black transition-colors"
      >
        <img src="/arrow-left-logo.svg" alt="arrow-left" className="w-5 h-5" />
        <span className="font-medium text-[16px]">вернуться назад</span>
      </button>
      <div className="text-start">
        <div className="mb-8">
          <Image
            src="/logo/logo-vspomni.svg"
            alt="ВСПОМНИ."
            width={150}
            height={30}
            className="h-8 w-auto"
            style={{ width: 'auto', height: 'auto' }}
          />
        </div>
        <h2 className="text-2xl font-semibold mb-2">Регистрация</h2>
        <p className="text-gray-500 mb-6">
          Уже есть аккаунт?{' '}
          <button
            onClick={onLogin}
            className="text-blue-500 hover:text-blue-600 font-medium"
          >
            Войти
          </button>
        </p>
        <YandexIdLoginButton />
      </div>

      <form onSubmit={handleSubmit} className="space-y-4" aria-busy={submitting}>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm text-gray-600 mb-1">Имя</label>
            <input
              type="text"
              placeholder="Имя"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              disabled={submitting}
              className="w-full px-4 py-3 bg-gray-100 border-0 rounded disabled:opacity-60"
            />
          </div>
          <div>
            <label className="block text-sm text-gray-600 mb-1">Фамилия</label>
            <input
              type="text"
              placeholder="Фамилия"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              disabled={submitting}
              className="w-full px-4 py-3 bg-gray-100 border-0 rounded disabled:opacity-60"
            />
          </div>
        </div>
        <div>
          <label className="block text-sm text-gray-600 mb-1">Email</label>
          <input
            type="email"
            placeholder="example@mail.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={submitting}
            className="w-full px-4 py-3 bg-gray-100 border-0 rounded disabled:opacity-60"
            required
          />
        </div>
        <div>
          <PhoneInput
            value={phone}
            onChange={(value) => setPhone(value.trim() ? value : '+7')}
            placeholder="+7 (900) 000-00-00"
          />
        </div>
        <div>
          <label className="block text-sm text-gray-600 mb-1">Пароль</label>
          <input
            type="password"
            placeholder="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={submitting}
            className="w-full px-4 py-3 bg-gray-100 border-0 rounded disabled:opacity-60"
            required
          />
        </div>

        <div className="flex items-start gap-3">
          <input
            type="checkbox"
            id="terms"
            checked={checked}
            onChange={(e) => setChecked(e.target.checked)}
            disabled={submitting}
            className="mt-1 w-5 h-5 accent-blue-500 cursor-pointer disabled:opacity-60"
          />
          <label
            htmlFor="terms"
            className="text-sm text-gray-600 leading-relaxed"
          >
            Нажимая на кнопку «Далее», я согласился с условиями{' '}
            <a
              href="#"
              className="text-blue-500 hover:text-blue-600 font-medium"
            >
              Публичной оферты
            </a>{' '}
            и выражаю своё согласие на обработку моих персональных данных в
            соответствии с{' '}
            <a
              href="#"
              className="text-blue-500 hover:text-blue-600 font-medium"
            >
              Политикой конфиденциальности
            </a>
          </label>
        </div>

        <button
          type="submit"
          disabled={!checked || submitting}
          aria-busy={submitting}
          className="w-full bg-black text-white rounded-full py-3 text-base font-medium hover:bg-gray-900 disabled:opacity-50 disabled:cursor-not-allowed transition-colors inline-flex items-center justify-center gap-2"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              Отправляем код…
            </>
          ) : (
            'Далее'
          )}
        </button>
        {submitting ? (
          <p className="text-center text-sm text-gray-500" role="status">
            Отправляем код на почту. Это может занять несколько секунд.
          </p>
        ) : null}
      </form>
    </div>
  )
}

export default RegisterForm
