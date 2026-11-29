import { formatCOP } from './money'

export type DeliveryType = 'domicilio' | 'recogida' | 'corregimiento'
export type FreeDeliveryMode = 'off' | 'always' | 'threshold'
export type FreeDeliveryStatus = { applies: boolean; showBar: boolean; remaining: number; progress: number }

export function freeDeliveryStatus(
  s: { mode: FreeDeliveryMode; threshold: number | null },
  subtotal: number,
): FreeDeliveryStatus {
  if (s.mode === 'always') return { applies: true, showBar: false, remaining: 0, progress: 1 }
  if (s.mode === 'threshold' && s.threshold && s.threshold > 0) {
    const remaining = Math.max(0, s.threshold - subtotal)
    return { applies: remaining === 0, showBar: true, remaining, progress: Math.min(1, subtotal / s.threshold) }
  }
  return { applies: false, showBar: false, remaining: 0, progress: 0 }
}

/** El domicilio gratis solo aplica a domicilio en Valledupar, nunca a corregimientos. */
export function totalLabel(type: DeliveryType, subtotal: number, freeApplies: boolean): string {
  const money = formatCOP(subtotal)
  if (type === 'corregimiento') return `Subtotal ${money} + envío por cotizar`
  if (type === 'domicilio' && !freeApplies) return `Subtotal ${money} + domicilio`
  return `Total ${money}`
}
