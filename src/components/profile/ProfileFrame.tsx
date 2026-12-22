'use client'

import Link from 'next/link'

const NAV_ITEM =
  'w-full text-left text-base font-semibold transition-colors hover:text-black sm:text-lg md:text-xl'

function navClass(active: boolean) {
  return `${NAV_ITEM} ${active ? 'text-black' : 'text-textgrey'}`
}

export type ProfileNavKey = 'global-info' | 'my-orders' | 'cashback' | 'logout'

export function ProfileFrame({
  active,
  children,
}: {
  active: ProfileNavKey
  children: React.ReactNode
}) {
  return (
    <div className="relative min-h-screen -mt-40 overflow-x-hidden text-black sm:-mt-74 md:-mt-90">
      <section className="relative z-20 container mx-auto px-4 pb-6 pt-24 sm:px-6 sm:pb-8 sm:pt-28 md:px-8 md:pb-12 md:pt-40" />

      <section className="relative z-10 container mx-auto mt-2 flex flex-col gap-4 px-2 py-4 sm:mt-10 sm:gap-8 sm:px-6 sm:py-6 md:gap-24 md:px-8 md:py-12 lg:flex-row">
        <aside className="-mt-4 h-fit w-full rounded-t-2xl border border-black bg-white/90 px-3 py-4 backdrop-blur-sm sm:mt-0 sm:rounded-2xl sm:px-4 sm:py-6 md:px-6 md:py-8 lg:sticky lg:top-24 lg:w-[369px] lg:bg-transparent">
          <nav className="mt-1 flex flex-col items-start gap-3 sm:gap-4 md:mt-8">
            <Link href="/profile" className={navClass(active === 'global-info')}>
              Общая информация
            </Link>
            <Link href="/profile?tab=my-orders" className={navClass(active === 'my-orders')}>
              Заказы
            </Link>
            <Link href="/profile/cashback" className={navClass(active === 'cashback')}>
              Кэшбэк
            </Link>
            <Link href="/profile?tab=logout" className={navClass(active === 'logout')}>
              Выйти
            </Link>
          </nav>
          <div className="mb-6 mt-8 h-px bg-textgrey md:mt-[55px]" />
          <div>
            <p className="mb-1 text-sm text-textgrey">Нужна помощь?</p>
            <Link
              href="https://t.me/vspomni_corp"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block text-md font-medium hover:underline"
            >
              Свяжитесь с нами
            </Link>
          </div>
        </aside>

        <div className="min-w-0 flex-1">{children}</div>
      </section>
    </div>
  )
}
