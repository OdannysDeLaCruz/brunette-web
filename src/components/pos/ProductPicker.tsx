'use client'

import { useEffect, useRef, useState } from 'react'
import { formatUnitCost } from '@/lib/domain/money'
import { formatQty } from '@/lib/domain/units'
import type { PosProduct, PosVariant } from '@/lib/pos/search'

export const NO_STOCK_SELLER = 'Sin stock en el sistema: pide a la administradora un ajuste'

/** Buscador y accesos rápidos. Tocar un producto lo agrega (o pide el color si tiene varios). */
export function ProductPicker({
  rol,
  quick,
  search,
  onPick,
  quickAdjust,
}: {
  rol: 'admin' | 'vendedor'
  quick: PosProduct[]
  search: (q: string) => Promise<PosProduct[]>
  onPick: (p: PosProduct, v: PosVariant) => void
  quickAdjust: (variantId: string, cantidad: number, motivo: string) => Promise<{ ok: boolean; error?: string }>
}) {
  const [q, setQ] = useState('')
  const [results, setResults] = useState<PosProduct[] | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [notice, setNotice] = useState<{ variantId: string; text: string } | null>(null)
  const [stockFix, setStockFix] = useState<Record<string, number>>({})
  const seq = useRef(0)

  useEffect(() => {
    const term = q.trim()
    if (term.length < 2) return
    const n = ++seq.current
    const t = setTimeout(async () => {
      const r = await search(term)
      if (n === seq.current) setResults(r)
    }, 250)
    return () => clearTimeout(t)
  }, [q, search])

  const list = q.trim().length >= 2 && results ? results : quick
  const stockOf = (v: PosVariant) => stockFix[v.variantId] ?? v.stock

  function pick(p: PosProduct, v: PosVariant) {
    if (stockOf(v) < p.minimo) {
      setNotice({ variantId: v.variantId, text: rol === 'admin' ? 'Sin stock en el sistema.' : NO_STOCK_SELLER })
      return
    }
    setNotice(null)
    setOpen(null)
    onPick(p, { ...v, stock: stockOf(v) })
  }

  async function adjust(v: PosVariant, p: PosProduct) {
    const raw = window.prompt(`¿Cuántos ${p.unidad === 'gramo' ? 'gramos' : 'unidades'} hay en la mano?`)
    const n = Number(raw)
    if (!raw || !Number.isInteger(n) || n <= 0) return
    const motivo = window.prompt('Motivo del ajuste', 'conteo en el local')
    if (!motivo?.trim()) return
    const r = await quickAdjust(v.variantId, n, motivo)
    if (!r.ok) return setNotice({ variantId: v.variantId, text: r.error ?? 'No se pudo ajustar.' })
    setStockFix((s) => ({ ...s, [v.variantId]: stockOf(v) + n }))
    setNotice({ variantId: v.variantId, text: `Ajustado: ahora hay ${formatQty(stockOf(v) + n, p.unidad)}.` })
  }

  return (
    <section className="space-y-3">
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Buscar producto o color…"
        aria-label="Buscar producto"
        className="h-12 w-full rounded-2xl border border-black/15 bg-white px-4 text-base outline-none focus:border-tinta"
      />
      {q.trim().length < 2 && <p className="text-xs font-semibold uppercase tracking-wide text-gris">Más vendidos</p>}
      <ul className="space-y-2">
        {list.map((p) => {
          const single = p.variants.length === 1 ? p.variants[0] : null
          const from = Math.min(...p.variants.map((v) => v.prices.publico))
          return (
            <li key={p.productId} className="rounded-2xl border border-black/10 bg-white">
              <button
                type="button"
                className="flex w-full items-center gap-3 p-3 text-left"
                onClick={() => (single ? pick(p, single) : setOpen(open === p.productId ? null : p.productId))}
              >
                {p.imagen ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.imagen} alt="" className="size-11 shrink-0 rounded-xl object-cover" />
                ) : (
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-suave text-lg">✦</span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{p.nombre}</span>
                  <span className="block text-xs text-gris">
                    {formatUnitCost(from)}
                    {p.unidad === 'gramo' ? ' / g' : ''} · {p.variants.length > 1 ? `${p.variants.length} colores` : `${formatQty(stockOf(p.variants[0]), p.unidad)} en stock`}
                  </span>
                </span>
                <span className="grid size-9 place-items-center rounded-full bg-tinta text-lg font-bold text-white">+</span>
              </button>
              {open === p.productId && (
                <div className="flex flex-wrap gap-2 px-3 pb-3">
                  {p.variants.map((v) => (
                    <button
                      key={v.variantId}
                      type="button"
                      aria-label={`Color ${v.color ?? ''}`}
                      onClick={() => pick(p, v)}
                      className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-semibold ${stockOf(v) < p.minimo ? 'border-dashed border-black/20 text-gris' : 'border-black/15'}`}
                    >
                      {v.hex && <span className="size-4 rounded-full border border-black/10" style={{ background: v.hex }} />}
                      {v.color}
                      <span className="text-xs font-normal text-gris">{formatQty(stockOf(v), p.unidad)}</span>
                    </button>
                  ))}
                </div>
              )}
              {notice && p.variants.some((v) => v.variantId === notice.variantId) && (
                <div className="flex flex-wrap items-center gap-2 px-3 pb-3">
                  <p className="text-sm font-medium text-rojo">{notice.text}</p>
                  {rol === 'admin' && stockOf(p.variants.find((v) => v.variantId === notice.variantId)!) < p.minimo && (
                    <button
                      type="button"
                      onClick={() => adjust(p.variants.find((v) => v.variantId === notice.variantId)!, p)}
                      className="rounded-full bg-tinta px-3 py-1 text-xs font-semibold text-white"
                    >
                      Ajuste rápido
                    </button>
                  )}
                </div>
              )}
            </li>
          )
        })}
      </ul>
      {list.length === 0 && <p className="text-sm text-gris">{q.trim().length >= 2 ? 'Sin resultados.' : 'Busca un producto para empezar.'}</p>}
    </section>
  )
}
