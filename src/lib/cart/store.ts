'use client'

import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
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
}

type CartState = {
  lines: CartLine[]
  addLine: (line: Omit<CartLine, 'qty'>, qty: number) => { added: number; capped: boolean }
  setQty: (variantId: string, qty: number) => void
  removeLine: (variantId: string) => void
  applyServerCorrections: (problems: CartProblem[]) => void
  clear: () => void
}

const cap = (qty: number, max: number | null) => (max == null ? qty : Math.min(qty, max))

export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      lines: [],
      addLine: (line, qty) => {
        const existing = get().lines.find((l) => l.variantId === line.variantId)
        const current = existing?.qty ?? 0
        const next = cap(current + qty, line.maxQty)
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
            .lines.map((l) => (l.variantId === variantId ? { ...l, qty: cap(qty, l.maxQty) } : l))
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
  return lines.reduce((sum, l) => sum + l.unitPrice * l.qty, 0)
}

export function cartCount(lines: CartLine[]): number {
  return lines.reduce((sum, l) => sum + l.qty, 0)
}
