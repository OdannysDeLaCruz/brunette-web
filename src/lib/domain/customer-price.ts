import { variantPrice, type PricingProduct, type PricingVariant } from './pricing'

export type CustomerType = 'publico' | 'peinadora' | 'mayorista'
export const CUSTOMER_TYPES: { value: CustomerType; label: string }[] = [
  { value: 'publico', label: 'Público' },
  { value: 'peinadora', label: 'Peinadora' },
  { value: 'mayorista', label: 'Mayorista' },
]

export type SpecialPrices = { precio_peinadora: number | null; precio_mayorista: number | null }

/** Precio de lista según el tipo de cliente. Los precios especiales son fijos (sin descuento por fecha); vacíos = público. */
export function listPrice(t: CustomerType, p: PricingProduct & SpecialPrices, v: PricingVariant, now: Date): number {
  const special = t === 'peinadora' ? p.precio_peinadora : t === 'mayorista' ? p.precio_mayorista : null
  return special ?? variantPrice(p, v, now).final
}

/** % rebajado por debajo del precio de lista (2 decimales; 0 si se cobra igual o más). */
export function discountPct(list: number, charged: number): number {
  if (list <= 0 || charged >= list) return 0
  return Math.round(((list - charged) / list) * 10000) / 100
}

/** La vendedora no puede pasar el tope; el admin no tiene tope. Nadie cobra por debajo de $0. */
export function withinCap(list: number, charged: number, rol: 'admin' | 'vendedor', capPct: number): boolean {
  if (charged < 0) return false
  if (rol === 'admin') return true
  return discountPct(list, charged) <= capPct
}

/** Fila embebida de product_special_prices (privada: solo admin y vendedoras; para el público llega null). */
export type SpecialPricesRow = SpecialPrices | SpecialPrices[] | null | undefined

/** Aplana el embebido de product_special_prices a { precio_peinadora, precio_mayorista } (null = precio público). */
export function specialPricesOf(row: SpecialPricesRow): SpecialPrices {
  const r = Array.isArray(row) ? row[0] : row
  return { precio_peinadora: r?.precio_peinadora ?? null, precio_mayorista: r?.precio_mayorista ?? null }
}
