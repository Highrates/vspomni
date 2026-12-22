'use client'

import { useLayoutEffect, useRef } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'

function HistoryTitle() {
  const ref = useRef<HTMLHeadingElement>(null)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return

    const fit = () => {
      el.style.removeProperty('width')
      void el.offsetWidth
      const range = document.createRange()
      range.selectNodeContents(el)
      const lines = new Map<number, { left: number; right: number }>()
      for (const rect of range.getClientRects()) {
        if (rect.width <= 1 || rect.height <= 1) continue
        const key = Math.round(rect.top)
        const line = lines.get(key)
        if (!line) {
          lines.set(key, { left: rect.left, right: rect.right })
        } else {
          line.left = Math.min(line.left, rect.left)
          line.right = Math.max(line.right, rect.right)
        }
      }
      const longest = Math.max(
        0,
        ...[...lines.values()].map((line) => line.right - line.left),
      )
      if (longest > 0) {
        el.style.width = `${Math.ceil(longest) + 1}px`
      }
    }

    fit()
    const observer = new ResizeObserver(() => fit())
    const frame = el.closest('section')
    if (frame) observer.observe(frame)
    window.addEventListener('resize', fit)
    void document.fonts?.ready.then(fit)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', fit)
    }
  }, [])

  return (
    <h6
      ref={ref}
      className="w-fit min-w-0 max-w-full text-center text-[14px] font-semibold leading-[1.25] text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.75)] select-none sm:text-[26px] md:text-[32px] lg:text-[40px] lg:leading-[1.15]"
    >
      История создания бренда
      <br className="sm:hidden" />
      <span className="hidden sm:inline"> </span>
      с первого дня
    </h6>
  )
}

export default function HistoryLine() {
  return (
    <section className="relative mt-4 mb-4 w-full px-0 sm:mt-6 sm:mb-6 md:mt-8 md:mb-8 lg:mt-10 lg:mb-10">
      <Link
        href="https://t.me/vspomni_nice"
        target="_blank"
        rel="noopener noreferrer"
        className="relative block w-full cursor-pointer"
      >
        <div className="relative h-[170px] w-full overflow-hidden rounded-[16px] sm:h-[240px] md:h-[300px] lg:h-[340px]">
          <Image
            src="/images/history-vspomni.png"
            alt="История создания ВСПОМНИ — Максим Кусков, Иван Городилов"
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 768px) 95vw, (max-width: 1600px) 98vw, 1536px"
            className="rounded-[16px] object-cover object-[center_35%]"
            priority={false}
          />
          <div className="absolute inset-0 z-[1] rounded-[16px] bg-black/45" />

          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center px-4 sm:px-8 md:px-10">
            <div className="flex max-w-full items-center justify-center gap-1.5 sm:gap-2 md:gap-2.5">
              <Image
                src="/telegram.svg"
                alt=""
                width={49}
                height={49}
                className="h-7 w-7 shrink-0 sm:h-10 sm:w-10 md:h-[49px] md:w-[49px]"
              />
              <HistoryTitle />
              <div className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/50 backdrop-blur-[10px] sm:flex md:h-[49px] md:w-[49px]">
                <ArrowUpRight
                  className="h-4 w-4 text-black md:h-5 md:w-5"
                  strokeWidth={1.5}
                />
              </div>
            </div>
          </div>
        </div>
      </Link>
    </section>
  )
}
