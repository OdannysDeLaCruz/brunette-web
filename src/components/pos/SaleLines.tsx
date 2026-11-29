'use client'

import { QtyStepper } from '@/components/tienda/QtyStepper'
import { discountPct, withinCap } from '@/lib/domain/customer-price'
import { formatCOP, formatUnitCost, roundToHundred } from '@/lib/domain/money'
import { lineLabel, lineTotal } from '@/lib/pos/sale'
import type { PosSaleLine } from '@/lib/pos/store'

const toNumber = (s: string) => {
  const n = Number(s.replace(/[$.\s]/g, '').replace(',', '.'))
  return Number.isFinite(n) ? n : 0
}

/** Líneas de la venta: cantidad, precio de lista, precio cobrado (o % de descuento) y total. */
export function SaleLines({
  lines,
  rol,
  cap,
  setQty,
  setPrice,
  remove,
}: {
  lines: PosSaleLine[]
  rol: 'admin' | 'vendedor'
  cap: number
  setQty: (variantId: string, qty: number) => void
  setPrice: (variantId: string, price: number) => void
  remove: (variantId: string) => void
}) {
  if (!lines.length) return <p className="rounded-2xl border border-dashed border-black/15 p-5 text-center text-sm text-gris">Toca un producto para agregarlo a la venta.</p>
  return (
    <ul className="space-y-2">
      {lines.map((l) => {
        const label = lineLabel(l)
        const pct = discountPct(l.listPrice, l.price)
        const overCap = !withinCap(l.listPrice, l.price, rol, cap)
        const belowCost = rol === 'admin' && l.cost != null && l.price < l.cost
        const perGram = l.unit === 'gramo'
        return (
          <li key={l.variantId} aria-label={label} className="space-y-2 rounded-2xl border border-black/10 bg-white p-3">
            <div className="flex items-start gap-2">
              <p className="min-w-0 flex-1 font-semibold leading-tight">{label}</p>
              <button type="button" aria-label={`Quitar ${label}`} onClick={() => remove(l.variantId)} className="text-gris">
                ✕
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <QtyStepper value={l.qty} onChange={(n) => setQty(l.variantId, n)} max={l.maxQty} min={l.min} step={l.step} unit={l.unit} size="sm" />
              <span className="ml-auto text-lg font-black">{formatCOP(lineTotal(l))}</span>
            </div>
            <div className="grid grid-cols-[1fr_5rem] gap-2 text-sm">
              <label className="block">
                <span className="text-xs text-gris">
                  Lista {formatUnitCost(l.listPrice)}
                  {perGram ? ' / g' : ''} · cobrado{perGram ? ' por gramo' : ''}
                </span>
                <input
                  inputMode="decimal"
                  aria-label={`Precio cobrado ${label}`}
                  value={String(l.price)}
                  onChange={(e) => setPrice(l.variantId, toNumber(e.target.value))}
                  className={`mt-0.5 h-10 w-full rounded-xl border px-3 font-semibold ${overCap ? 'border-rojo' : 'border-black/15'}`}
                />
              </label>
              <label className="block">
                <span className="text-xs text-gris">% desc.</span>
                <input
                  inputMode="decimal"
                  aria-label={`Descuento % ${label}`}
                  value={pct ? String(pct) : ''}
                  placeholder="0"
                  onChange={(e) => {
                    const p = Math.min(100, Math.max(0, toNumber(e.target.value)))
                    const raw = l.listPrice * (1 - p / 100)
                    setPrice(l.variantId, perGram ? Math.round(raw * 100) / 100 : roundToHundred(raw))
                  }}
                  className="mt-0.5 h-10 w-full rounded-xl border border-black/15 px-3"
                />
              </label>
            </div>
            {overCap && <p className="text-xs font-semibold text-rojo">Descuento máximo {cap}%</p>}
            {belowCost && <p className="text-xs font-semibold text-amber-700">Por debajo del costo</p>}
          </li>
        )
      })}
    </ul>
  )
}
