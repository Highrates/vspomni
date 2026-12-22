import type { CashbackPublicSettings } from '@/api/cashbackApi'

function expireLabel(days: number): string {
  if (days <= 0) return 'без срока'
  return `${days} дн.`
}

export function CashbackRulesLiveSettings({
  settings,
}: {
  settings: CashbackPublicSettings
}) {
  return (
    <section className="mb-10 rounded-xl border border-black/10 p-4 sm:p-5">
      <h2 className="text-lg font-semibold">Текущие условия программы</h2>
      {settings.enabled ? (
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-black/70 sm:text-base">
          <li>Начисление: {settings.earnPercent}% от суммы товаров после скидок, без доставки</li>
          <li>Списание: не больше {settings.maxSpendPercent}% суммы заказа</li>
          <li>Картой остаётся не меньше {settings.minCardAmountRub} ₽</li>
          <li>Срок действия баллов: {expireLabel(settings.expireDays)}</li>
        </ul>
      ) : (
        <p className="mt-3 text-sm text-black/70 sm:text-base">
          Программа сейчас выключена. Уже начисленные баллы сохраняются, списание закрыто.
        </p>
      )}
    </section>
  )
}
