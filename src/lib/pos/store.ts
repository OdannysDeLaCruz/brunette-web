'use client'

import { create } from 'zustand'
import type { CustomerType } from '@/lib/domain/customer-price'
import { clampQty } from '@/lib/domain/units'
import type { PaymentMethod } from './cash'
import type { PosLine } from './sale'

/** Línea del POS con sus tres precios de lista, para recalcular al cambiar el tipo de cliente. */
export type PosSaleLine = PosLine & { prices: Record<CustomerType, number> }

type PosSaleState = {
  tipo: CustomerType
  lines: PosSaleLine[]
  medio: PaymentMethod
  recibido: number | null
  add: (line: Omit<PosSaleLine, 'qty' | 'listPrice' | 'price'>) => void
  setQty: (variantId: string, qty: number) => void
  setPrice: (variantId: string, price: number) => void
  remove: (variantId: string) => void
  setTipo: (tipo: CustomerType) => void
  setMedio: (medio: PaymentMethod) => void
  setRecibido: (n: number | null) => void
  clear: () => void
}

/** Venta en curso del POS (en memoria: no se guarda en el navegador). */
export const usePosSale = create<PosSaleState>((set) => ({
  tipo: 'publico',
  lines: [],
  medio: 'efectivo',
  recibido: null,
  add: (line) =>
    set((s) => {
      const rules = { unit: line.unit, min: line.min, step: line.step }
      const existing = s.lines.find((l) => l.variantId === line.variantId)
      if (existing)
        return { lines: s.lines.map((l) => (l === existing ? { ...l, qty: clampQty(l.qty + line.step, rules, line.maxQty) } : l)) }
      const list = line.prices[s.tipo]
      return { lines: [...s.lines, { ...line, qty: line.min, listPrice: list, price: list }] }
    }),
  setQty: (variantId, qty) =>
    set((s) => ({ lines: s.lines.map((l) => (l.variantId === variantId ? { ...l, qty: clampQty(qty, { unit: l.unit, min: l.min, step: l.step }, l.maxQty) } : l)) })),
  setPrice: (variantId, price) => set((s) => ({ lines: s.lines.map((l) => (l.variantId === variantId ? { ...l, price } : l)) })),
  remove: (variantId) => set((s) => ({ lines: s.lines.filter((l) => l.variantId !== variantId) })),
  setTipo: (tipo) => set((s) => ({ tipo, lines: s.lines.map((l) => ({ ...l, listPrice: l.prices[tipo], price: l.prices[tipo] })) })),
  setMedio: (medio) => set({ medio, recibido: null }),
  setRecibido: (recibido) => set({ recibido }),
  clear: () => set({ tipo: 'publico', lines: [], medio: 'efectivo', recibido: null }),
}))
