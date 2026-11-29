'use client'

import { useState } from 'react'
import { useCart } from '@/lib/cart/store'
import { getAvailability, maxOrderQty } from '@/lib/domain/availability'
import type { ProductSummary } from '@/lib/catalog/types'
import { addedToast } from './Toaster'

/** Botón "+" de la tarjeta para productos de una sola variante. */
export function QuickAdd({ p }: { p: ProductSummary }) {
  const addLine = useCart((s) => s.addLine)
  const [flash, setFlash] = useState<'ok' | 'max' | null>(null)
  const v = p.variants[0]
  const availability = getAvailability(v)

  return (
    <button
      type="button"
      aria-label={`Agregar ${p.name} al carrito`}
      onClick={() => {
        const r = addLine(
          {
            variantId: v.id,
            productId: p.id,
            slug: p.slug,
            name: p.name,
            colorName: v.label,
            imageUrl: p.imageUrl,
            unitPrice: v.finalPrice,
            maxQty: maxOrderQty(availability),
            unit: p.unit ?? 'unidad',
            min: p.min ?? 1,
            step: p.step ?? 1,
            backorderDays: availability.kind === 'backorder' ? availability.days : null,
          },
          p.min ?? 1,
        )
        setFlash(r.added > 0 ? 'ok' : 'max')
        addedToast(p.name, r.added)
        setTimeout(() => setFlash(null), 1200)
      }}
      className={`grid size-9 place-items-center rounded-xl text-xl font-bold shadow-pop-sm transition active:scale-90 ${flash === 'max' ? 'bg-tinta text-white' : flash === 'ok' ? 'bg-exito text-white' : 'bg-white text-fucsia'}`}
    >
      {flash === 'ok' ? '✓' : flash === 'max' ? '!' : '+'}
    </button>
  )
}
