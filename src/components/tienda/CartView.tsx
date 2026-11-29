'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { TrashIcon } from '@/components/ui/icons'
import { createOrder } from '@/app/actions/create-order'
import { useCart } from '@/lib/cart/store'
import { formatCOP } from '@/lib/domain/money'
import { useHydrated } from '@/lib/use-hydrated'
import { CheckoutForm, type CheckoutStore } from './CheckoutForm'
import { FreeDeliveryBar } from './FreeDeliveryBar'
import { waKey } from './OpenWhatsApp'
import { ProductImage } from './ProductImage'
import { QtyStepper } from './QtyStepper'

export function CartView({ store }: { store: CheckoutStore }) {
  const hydrated = useHydrated()
  const router = useRouter()
  const lines = useCart((s) => s.lines)
  const setQty = useCart((s) => s.setQty)
  const removeLine = useCart((s) => s.removeLine)
  const [notice, setNotice] = useState<string | null>(null)

  if (!hydrated) return <div className="h-64 animate-pulse" />

  if (!lines.length) {
    return (
      <div className="mx-4 mt-6 space-y-4">
        {notice && (
          <p role="alert" className="rounded-pop border-2 border-fucsia bg-rosa p-3 text-sm font-semibold">
            {notice}
          </p>
        )}
      <div className="rounded-pop-lg border-2 border-dashed border-tinta/30 p-10 text-center">
        <p className="font-display text-2xl font-extrabold">Tu carrito está vacío</p>
        <p className="mt-1 text-sm text-gris">Agrega lo que te recomendaron y pide por WhatsApp.</p>
        <Link href="/" className="mt-5 inline-block rounded-pop bg-fucsia px-5 py-3 font-display font-extrabold text-white">
          Ver productos
        </Link>
      </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-xl space-y-6 px-4">
      <ul className="space-y-3">
        {lines.map((l) => (
          <li key={l.variantId} className="flex gap-3 rounded-[20px] border-2 border-tinta bg-white p-2.5">
            <Link href={`/producto/${l.slug}`} className="relative size-20 shrink-0 overflow-hidden rounded-[14px] bg-rosa">
              <ProductImage src={l.imageUrl} alt={l.name} sizes="80px" />
            </Link>
            <div className="flex min-w-0 flex-1 flex-col">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold">{l.name}</p>
                  {l.colorName && <p className="text-xs text-gris">Color {l.colorName}</p>}
                  {l.backorderDays && <p className="text-xs font-bold text-[#b36b00]">Bajo pedido · llega en {l.backorderDays} días</p>}
                </div>
                <button type="button" aria-label={`Quitar ${l.name}`} onClick={() => removeLine(l.variantId)} className="p-1 text-gris">
                  <TrashIcon width={18} height={18} />
                </button>
              </div>
              <div className="mt-auto flex items-end justify-between pt-2">
                <QtyStepper size="sm" value={l.qty} max={l.maxQty} onChange={(n) => setQty(l.variantId, n)} />
                <span className="font-display text-base font-extrabold">{formatCOP(l.unitPrice * l.qty)}</span>
              </div>
              {l.maxQty != null && l.qty >= l.maxQty && <p className="mt-1 text-xs font-bold text-fucsia">Solo quedan {l.maxQty}</p>}
            </div>
          </li>
        ))}
      </ul>

      <FreeDeliveryBar settings={{ mode: store.envio_gratis_modo, threshold: store.envio_gratis_desde }} />

      <CheckoutForm
        store={store}
        submit={createOrder}
        onNotice={setNotice}
        onSuccess={(r) => {
          sessionStorage.setItem(waKey(r.token), r.whatsappUrl)
          router.replace(`/pedido/${r.token}`)
        }}
      />
    </div>
  )
}
