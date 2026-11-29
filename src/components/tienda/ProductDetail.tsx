'use client'

import Link from 'next/link'
import { useState } from 'react'
import { ArrowLeftIcon } from '@/components/ui/icons'
import { Sticker } from '@/components/ui/Sticker'
import { useCart } from '@/lib/cart/store'
import type { ProductDetailData } from '@/lib/catalog/types'
import { availabilityLabel, getAvailability, maxOrderQty } from '@/lib/domain/availability'
import { formatCOP } from '@/lib/domain/money'
import { Gallery } from './Gallery'
import { QtyStepper } from './QtyStepper'
import { VariantPicker } from './VariantPicker'

const SHORT = 140

export function ProductDetail({ p }: { p: ProductDetailData }) {
  const firstAvailable = p.variants.find((v) => getAvailability(v).kind !== 'sold_out') ?? p.variants[0]
  const [variantId, setVariantId] = useState(firstAvailable.id)
  const [qty, setQty] = useState(1)
  const [expanded, setExpanded] = useState(false)
  const [added, setAdded] = useState<null | 'ok' | 'max'>(null)
  const addLine = useCart((s) => s.addLine)

  const v = p.variants.find((x) => x.id === variantId) ?? firstAvailable
  const availability = getAvailability(v)
  const max = maxOrderQty(availability)
  const soldOut = availability.kind === 'sold_out'
  const images = v.images.length ? v.images : p.images
  const longText = p.descripcion.length > SHORT
  const text = longText && !expanded ? `${p.descripcion.slice(0, SHORT).replace(/\s+\S*$/, '')}…` : p.descripcion

  const choose = (id: string) => {
    setVariantId(id)
    setQty(1)
    setAdded(null)
  }

  const add = () => {
    const r = addLine(
      {
        variantId: v.id,
        productId: p.id,
        slug: p.slug,
        name: p.name,
        colorName: p.hasColors ? v.label ?? v.colorName : null,
        imageUrl: images[0] ?? null,
        unitPrice: v.finalPrice,
        maxQty: max,
        backorderDays: availability.kind === 'backorder' ? availability.days : null,
      },
      qty,
    )
    setAdded(r.added > 0 ? 'ok' : 'max')
  }

  return (
    <div className="pb-32">
      <div className="relative aspect-square max-h-[60vh] w-full overflow-hidden rounded-b-[34px] border-b-2 border-tinta bg-amarillo sm:mx-auto sm:mt-4 sm:max-w-xl sm:rounded-[34px] sm:border-2">
        <Gallery images={images} alt={p.name} tone={v.swatchHex} kind={p.categorySlug === 'trenzas' ? 'hair' : 'other'} />
        <Link
          href={p.categorySlug ? `/categoria/${p.categorySlug}` : '/'}
          aria-label="Volver"
          className="absolute left-4 top-4 grid size-10 place-items-center rounded-xl border-2 border-tinta bg-white"
        >
          <ArrowLeftIcon />
        </Link>
        {p.pct > 0 && (
          <Sticker tone="fucsia" rotate={6} className="absolute right-4 top-5 text-sm">
            -{p.pct}%
          </Sticker>
        )}
      </div>

      <div className="mx-auto max-w-xl space-y-4 px-4 pt-5">
        <div>
          {p.categoryName && <p className="text-xs font-bold uppercase tracking-widest text-fucsia">{p.categoryName}</p>}
          <h1 className="mt-1 font-display text-[28px] font-extrabold leading-none tracking-tighter">{p.name}</h1>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-display text-2xl font-extrabold">{formatCOP(v.finalPrice)}</span>
            {v.originalPrice > v.finalPrice && <s className="text-sm text-gris">{formatCOP(v.originalPrice)}</s>}
            {p.peso_g && <span className="text-xs text-gris">· {p.peso_g} g</span>}
          </div>
        </div>

        {p.hasColors && (
          <div className="space-y-2">
            <p className="text-sm">
              Color: <b>{[v.label, v.colorName && v.colorName !== v.label ? v.colorName : null].filter(Boolean).join(' · ')}</b>
            </p>
            <VariantPicker variants={p.variants} value={v.id} onChange={choose} />
          </div>
        )}

        <p className={`text-sm font-bold ${availability.kind === 'in_stock' ? 'text-exito' : availability.kind === 'backorder' ? 'text-[#b36b00]' : 'text-gris'}`}>
          <span aria-hidden>● </span>
          <span>{availabilityLabel(availability)}</span>
        </p>

        {!soldOut && (
          <div className="flex items-center gap-3">
            <QtyStepper value={qty} onChange={setQty} max={max} />
            {max != null && qty >= max && <span className="text-sm font-bold text-fucsia">Solo quedan {max}</span>}
          </div>
        )}

        {p.descripcion && (
          <div className="text-[15px] leading-relaxed text-tinta/85">
            <p>{text}</p>
            {longText && (
              <button type="button" onClick={() => setExpanded((x) => !x)} className="mt-1 font-bold text-fucsia">
                {expanded ? 'Ver menos' : 'Ver más'}
              </button>
            )}
          </div>
        )}

        <p className="rounded-pop bg-menta px-3 py-2 text-xs font-semibold">Domicilio en Valledupar · Recoge en tienda · Envíos a corregimientos</p>
      </div>

      <div className="fixed inset-x-3 bottom-3 z-30 mx-auto flex max-w-xl items-center justify-between gap-3 rounded-[20px] bg-tinta p-2 pl-4 text-white shadow-[0_10px_30px_rgba(29,15,43,.35)]">
        {added === 'ok' ? (
          <Link href="/carrito" className="font-display text-sm font-extrabold text-amarillo">
            ✓ Agregado · Ver carrito →
          </Link>
        ) : added === 'max' ? (
          <span className="text-sm font-bold text-amarillo">Ya tienes todo el stock en tu carrito</span>
        ) : (
          <span className="font-display text-xl font-extrabold">{formatCOP(v.finalPrice * qty)}</span>
        )}
        <button
          type="button"
          onClick={add}
          disabled={soldOut}
          className="rounded-[14px] bg-amarillo px-5 py-3 font-display text-sm font-extrabold text-tinta transition active:scale-95 disabled:opacity-40"
        >
          Agregar +
        </button>
      </div>
    </div>
  )
}
