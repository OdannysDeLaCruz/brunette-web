import { roundToHundred } from './money'

export type Unit = 'unidad' | 'gramo'
export type QtyRules = { unit: Unit; min: number; step: number }

export const UNIT_RULES: QtyRules = { unit: 'unidad', min: 1, step: 1 }

/**
 * Total de una línea. Por unidad: precio (ya redondeado) × cantidad.
 * Por gramo: precio por gramo × gramos, redondeado a la centena en el total (no en el precio por gramo).
 */
export function lineAmount(unitPrice: number, qty: number, unit: Unit): number {
  return unit === 'gramo' ? roundToHundred(unitPrice * qty) : unitPrice * qty
}

export function isValidQty(qty: number, r: QtyRules): boolean {
  return Number.isInteger(qty) && qty >= r.min && (qty - r.min) % r.step === 0
}

/** Mayor cantidad válida que cabe en `limit` (0 si ni el mínimo cabe). */
export function maxValidQty(limit: number, r: QtyRules): number {
  if (limit < r.min) return 0
  return r.min + Math.floor((limit - r.min) / r.step) * r.step
}

/** Lleva cualquier número a una cantidad válida (redondea hacia abajo al paso, respeta mínimo y tope). */
export function clampQty(qty: number, r: QtyRules, max: number | null): number {
  let q = Math.max(r.min, r.min + Math.floor((qty - r.min) / r.step) * r.step)
  if (max != null) q = Math.min(q, maxValidQty(max, r))
  return q
}

export function formatQty(qty: number, unit: Unit): string {
  if (unit === 'gramo') return `${qty.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')} g`
  return String(qty)
}
