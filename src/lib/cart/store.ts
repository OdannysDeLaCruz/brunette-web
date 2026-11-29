'use client'

import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { clampQty, lineAmount, type QtyRules, type Unit } from '@/lib/domain/units'
import type { CartProblem } from '@/lib/orders/types'

export type CartLine = {
  variantId: string
  productId: string
  slug: string
  name: string
  colorName: string | null
  imageUrl: string | null
  unitPrice: number
  qty: number
  /** null = sin tope (bajo pedido) */
  maxQty: number | null
  backorderDays: number | null
  /** venta por peso: qty en gramos, con mínimo y salto */
  unit?: Unit
  min?: number
  step?: number
}

type CartState = {
  lines: CartLine[]
  addLine: (line: Omit<CartLine, 'qty'>, qty: number) => { added: number; capped: boolean }
  setQty: (variantId: string, qty: number) => void
  removeLine: (variantId: string) => void
  applyServerCorrections: (problems: CartProblem[]) => void
  clear: () => void
}

const rulesOf = (l: Pick<CartLine, 'unit' | 'min' | 'step'>): QtyRules => ({ unit: l.unit ?? 'unidad', min: l.min ?? 1, step: l.step ?? 1 })
/** Cantidad válida más cercana por debajo (0 = quitar la línea). */
const fit = (qty: number, l: Pick<CartLine, 'unit' | 'min' | 'step' | 'maxQty'>) => {
  const r = rulesOf(l)
  if (qty < r.min) return 0
  const q = clampQty(qty, r, l.maxQty)
  return q < r.min ? 0 : q
}

export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      lines: [],
      addLine: (line, qty) => {
        const existing = get().lines.find((l) => l.variantId === line.variantId)
        const current = existing?.qty ?? 0
        const next = fit(current + qty, line)
        const added = Math.max(0, next - current)
        const capped = added < qty
        if (next > 0) {
          const merged: CartLine = { ...line, qty: next }
          set({
            lines: existing
              ? get().lines.map((l) => (l.variantId === line.variantId ? merged : l))
              : [...get().lines, merged],
          })
        }
        return { added, capped }
      },
      setQty: (variantId, qty) =>
        set({
          lines: get()
            .lines.map((l) => (l.variantId === variantId ? { ...l, qty: fit(qty, l) } : l))
            .filter((l) => l.qty > 0),
        }),
      removeLine: (variantId) => set({ lines: get().lines.filter((l) => l.variantId !== variantId) }),
      applyServerCorrections: (problems) => {
        const byId = new Map(problems.map((p) => [p.variantId, p]))
        set({
          lines: get()
            .lines.flatMap((l) => {
              const p = byId.get(l.variantId)
              if (!p) return [l]
              if (p.kind === 'exceeds_stock') {
                const max = p.maxQty ?? 0
                return max > 0 ? [{ ...l, qty: Math.min(l.qty, max), maxQty: max, backorderDays: null }] : []
              }
              if (p.kind === 'availability_changed') {
                if (p.backorderDays) return [{ ...l, maxQty: null, backorderDays: p.backorderDays }]
                const max = p.maxQty ?? 0
                return max > 0 ? [{ ...l, qty: Math.min(l.qty, max), maxQty: max, backorderDays: null }] : []
              }
              if (p.kind === 'price_changed' && p.newPrice != null) return [{ ...l, unitPrice: p.newPrice }]
              return []
            }),
        })
      },
      clear: () => set({ lines: [] }),
    }),
    { name: 'carrito-v1', storage: createJSONStorage(() => localStorage) },
  ),
)

export function cartSubtotal(lines: CartLine[]): number {
  return lines.reduce((sum, l) => sum + lineAmount(l.unitPrice, l.qty, l.unit ?? 'unidad'), 0)
}

export function cartCount(lines: CartLine[]): number {
  return lines.reduce((sum, l) => sum + (l.unit === 'gramo' ? 1 : l.qty), 0)
}
