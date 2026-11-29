import { roundToHundred } from './money'
import { bogotaDate } from './time'
import type { Unit } from './units'

export type PricingProduct = {
  precio: number
  descuento_pct: number | null
  descuento_desde: string | null
  descuento_hasta: string | null
  /** 'gramo': `precio` es por gramo y no se redondea (se redondea el total de la línea) */
  unidad?: Unit
}
export type PricingVariant = { precio: number | null }
export type Price = { final: number; original: number; pct: number }

export function activeDiscountPct(p: PricingProduct, now: Date): number {
  const pct = p.descuento_pct ?? 0
  if (pct <= 0) return 0
  const today = bogotaDate(now)
  if (p.descuento_desde && today < p.descuento_desde) return 0
  if (p.descuento_hasta && today > p.descuento_hasta) return 0
  return pct
}

/** Regla única de precio: (precio de la variante ?? precio del producto) × (1 − descuento), a la centena. */
export function variantPrice(p: PricingProduct, v: PricingVariant, now: Date): Price {
  const original = v.precio ?? p.precio
  const pct = activeDiscountPct(p, now)
  const discounted = original * (1 - pct / 100)
  const final = pct <= 0 ? original : p.unidad === 'gramo' ? Math.round(discounted * 100) / 100 : roundToHundred(discounted)
  return { final, original, pct }
}

export function cardPrice(
  p: PricingProduct,
  vs: PricingVariant[],
  now: Date,
): Price & { desde: boolean } {
  const prices = (vs.length ? vs : [{ precio: null }]).map((v) => variantPrice(p, v, now))
  const lowest = prices.reduce((a, b) => (b.final < a.final ? b : a))
  const desde = new Set(prices.map((x) => x.final)).size > 1
  return { ...lowest, desde }
}
