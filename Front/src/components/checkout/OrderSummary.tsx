'use client'

import { PromoCodeInput } from './PromoCodeInput'
import { CashbackSpendBlock } from './CashbackSpendBlock'
import { Summary } from './Summary'
import { useCashbackCheckout } from '@/stores/useCashback'
import { useCartStore } from '@/stores/useCart'
import CartCard from '../cart/CartCard'
import { cartSubtotal, describePromo } from '@/lib/promo'


export default function OrderSummary() {
  const {
    items,
    totalItems,
    totalPrice,
    discountType,
    discountValueType,
    discountValue,
    promoScope,
    appliedPromoCode,
    promoItemsDiscount,
    shippingPrice,
    shippingLoading,
    shippingCarrier,
    decreaseQuantity,
    increaseQuantity,
    removeItem,
  } = useCartStore()

  const cashbackSpend = useCashbackCheckout((s) => s.spend)
  const subtotal = cartSubtotal(items)
  const promoLabel = describePromo({
    appliedPromoCode,
    discountType,
    discountValueType,
    discountValue,
    promoScope,
  })

  return (
    <section className="select-none min-w-0">
      <div className="mb-3 flex items-end justify-between gap-3 sm:mb-6 lg:mb-8">
        <h2 className="text-lg font-semibold leading-tight text-black sm:text-2xl lg:text-[32px]">
          Ваш заказ
        </h2>
        <p className="shrink-0 text-[13px] text-black/45 sm:text-sm">
          {totalItems}{' '}
          {totalItems === 1 ? 'товар' : totalItems < 5 ? 'товара' : 'товаров'}
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:gap-4">

        {items.length > 0 ? (
          items.map((item) => (
            <CartCard
              key={item.id}
              product={item.product}
              quantity={item.quantity}
              size={item.size}
              onDecrease={() => decreaseQuantity(item.id)}
              onIncrease={() => increaseQuantity(item.id)}
              onRemove={() => removeItem(item.id)}
            />
          ))
        ) : (
          <p className="text-black/60 text-center py-10">Корзина пуста</p>
        )}
      </div>

      <PromoCodeInput />
      <CashbackSpendBlock />

      <Summary
        total={totalPrice}
        subtotal={subtotal}
        itemsDiscount={promoItemsDiscount}
        promoLabel={promoLabel}
        totalItems={totalItems}
        shipping={shippingPrice}
        shippingLoading={shippingLoading}
        shippingCarrier={shippingCarrier ?? null}
        cashbackSpend={appliedPromoCode ? 0 : cashbackSpend}
      />
    </section>
  )
}
