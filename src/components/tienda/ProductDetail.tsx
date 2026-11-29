'use client'

import Link from 'next/link'
import { useState } from 'react'
import { ArrowLeftIcon } from '@/components/ui/icons'
import { Sticker } from '@/components/ui/Sticker'
import { useCart } from '@/lib/cart/store'
import type { ProductDetailData } from '@/lib/catalog/types'
import { availabilityLabel, getAvailability, maxOrderQty } from '@/lib/domain/availability'
import { formatCOP } from '@/lib/domain/money'
import { formatQty, lineAmount, maxValidQty, type QtyRules } from '@/lib/domain/units'
import { Gallery } from './Gallery'
import { addedToast } from './Toaster'
import { QtyStepper } from './QtyStepper'
import { VariantPicker } from './VariantPicker'

const SHORT = 140

export function ProductDetail({ p }: { p: ProductDetailData }) {
  const rules: QtyRules = { unit: p.unit ?? 'unidad', min: p.min ?? 1, step: p.step ?? 1 }
  const byWeight = rules.unit === 'gramo'
  const firstAvailable = p.variants.find((v) => getAvailability(v).kind !== 'sold_out') ?? p.variants[0]
  const [variantId, setVariantId] = useState(firstAvailable.id)
  const [qty, setQty] = useState(rules.min)
  const [expanded, setExpanded] = useState(false)
  const addLine = useCart((s) => s.addLine)

  const v = p.variants.find((x) => x.id === variantId) ?? firstAvailable
  const availability = getAvailability(v)
  const rawMax = maxOrderQty(availability)
  const max = rawMax == null ? null : maxValidQty(rawMax, rules)
  const soldOut = max === 0
  const images = v.images.length ? v.images : p.images
  const longText = p.descripcion.length > SHORT
  const text = longText && !expanded ? `${p.descripcion.slice(0, SHORT).replace(/\s+\S*$/, '')}…` : p.descripcion

  const choose = (id: string) => {
    setVariantId(id)
    setQty(rules.min)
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
        unit: rules.unit,
        min: rules.min,
        step: rules.step,
      },
      qty,
    )
    addedToast(p.name + (p.hasColors && v.label ? ` · ${v.label}` : ''), r.added)
  }

  const availTone = availability.kind === 'in_stock' ? 'text-exito' : availability.kind === 'backorder' ? 'text-[#c27a00]' : 'text-gris'

  return (
    <div className="pb-28">
      <div className="relative aspect-square max-h-[56vh] w-full overflow-hidden bg-rosa sm:mx-auto sm:mt-4 sm:max-w-xl sm:rounded-3xl">
        <Gallery images={images} alt={p.name} tone={v.swatchHex} kind={p.categorySlug === 'trenzas' ? 'hair' : 'other'} />
        <Link
          href={p.categorySlug ? `/categoria/${p.categorySlug}` : '/'}
          aria-label="Volver"
          className="absolute left-4 top-4 grid size-10 place-items-center rounded-xl bg-white shadow-pop-sm"
        >
          <ArrowLeftIcon />
        </Link>
      </div>

      <div className="relative mx-auto -mt-5 max-w-xl space-y-4 rounded-t-3xl bg-white px-4 pt-5 sm:mt-0">
        <div>
          {p.categoryName && <p className="text-xs font-semibold text-gris">{p.categoryName}</p>}
          <h1 className="mt-0.5 text-[22px] font-bold leading-tight tracking-tight">{p.name}</h1>
          <div className="mt-1.5 flex items-center gap-2">
            <span className="text-[22px] font-bold">{byWeight ? `${formatCOP(v.finalPrice)} / g` : formatCOP(v.finalPrice)}</span>
            {v.originalPrice > v.finalPrice && <s className="text-sm text-gris">{byWeight ? `${formatCOP(v.originalPrice)} / g` : formatCOP(v.originalPrice)}</s>}
            {p.pct > 0 && <Sticker rotate={0}>-{p.pct}%</Sticker>}
          </div>
        </div>

        {p.hasColors && (
          <div className="space-y-2">
            <p className="text-xs font-semibold text-gris">
              Color: <b className="text-tinta">{[v.label, v.colorName && v.colorName !== v.label ? v.colorName : null].filter(Boolean).join(' · ')}</b>
            </p>
            <VariantPicker variants={p.variants} value={v.id} onChange={choose} />
          </div>
        )}

        <div className="grid grid-cols-3 gap-2">
          {p.peso_g && (
            <div className="rounded-xl bg-suave p-2.5 text-[11px] text-gris">
              <b className="block text-sm text-tinta">{p.peso_g} g</b>Peso
            </div>
          )}
          <div className={`col-span-2 rounded-xl bg-suave p-2.5 text-sm font-bold ${availTone}`}>
            <span aria-hidden>● </span>
            <span>{soldOut ? 'Agotado' : availabilityLabel(availability)}</span>
            {byWeight && availability.kind === 'in_stock' && !soldOut && <span className="block text-xs font-semibold text-gris">{formatQty(v.stock, 'gramo')} disponibles</span>}
            {!byWeight && max != null && qty >= max && !soldOut && <span className="block text-xs font-semibold text-fucsia">Solo quedan {max}</span>}
          </div>
        </div>

        {p.descripcion && (
          <div className="text-[14px] leading-relaxed text-tinta/75">
            <p>{text}</p>
            {longText && (
              <button type="button" onClick={() => setExpanded((x) => !x)} className="mt-1 font-semibold text-fucsia">
                {expanded ? 'Ver menos' : 'Ver más'}
              </button>
            )}
          </div>
        )}

        <p className="rounded-xl bg-menta px-3 py-2 text-xs font-semibold text-exito">Domicilio en Valledupar · Recoge en tienda · Envíos a corregimientos</p>

      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-black/[0.04] bg-white/95 px-4 pb-5 pt-3 shadow-[0_-6px_24px_rgba(17,17,17,.06)] backdrop-blur">
        <div className="mx-auto flex max-w-xl gap-2.5">
          {!soldOut && <QtyStepper value={qty} onChange={setQty} max={max} min={rules.min} step={rules.step} unit={rules.unit} />}
          <button
            type="button"
            onClick={add}
            disabled={soldOut}
            className="h-11 flex-1 rounded-xl bg-fucsia text-sm font-bold text-white transition active:scale-[.98] disabled:bg-suave disabled:text-gris"
          >
            Agregar · {formatCOP(lineAmount(v.finalPrice, qty, rules.unit))}
          </button>
        </div>
      </div>
    </div>
  )
}
