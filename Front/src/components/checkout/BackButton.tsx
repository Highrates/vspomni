'use client'

export default function BackButton() {
  return (
    <button
      type="button"
      className="inline-flex min-h-11 items-center gap-2 text-black/55 transition-colors hover:text-black"
      onClick={() => window.history.back()}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/arrow-left-logo.svg" alt="" className="h-5 w-5" />
      <span className="text-[15px] font-medium sm:text-base">Назад</span>
    </button>
  )
}
