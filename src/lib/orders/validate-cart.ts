import { getAvailability, maxOrderQty } from '@/lib/domain/availability'
import { variantPrice } from '@/lib/domain/pricing'
import { UNIT_RULES, isValidQty, lineAmount, maxValidQty } from '@/lib/domain/units'
import type { CartLineInput, CartProblem, PricedItem, VariantRow } from './types'

export type ValidateResult = { ok: true; items: PricedItem[]; subtotal: number } | { ok: false; problems: CartProblem[] }

/** Recalcula precios y disponibilidad desde la base de datos. Nunca confía en el navegador. */
export function validateCart(lines: CartLineInput[], rows: VariantRow[], now: Date): ValidateResult {
  if (lines.length === 0) return { ok: false, problems: [] }
  const byId = new Map(rows.map((r) => [r.variantId, r]))
  const problems: CartProblem[] = []
  const items: PricedItem[] = []

  for (const line of lines) {
    const r = byId.get(line.variantId)
    if (!r) {
      problems.push({ variantId: line.variantId, kind: 'not_found' })
      continue
    }
    if (!r.activo) {
      problems.push({ variantId: line.variantId, kind: 'inactive' })
      continue
    }
    if (!Number.isInteger(line.qty) || line.qty <= 0) {
      problems.push({ variantId: line.variantId, kind: 'not_found' })
      continue
    }
    const rules = r.rules ?? UNIT_RULES
    if (!isValidQty(line.qty, rules)) {
      problems.push({ variantId: line.variantId, kind: 'invalid_qty' })
      continue
    }
    const availability = getAvailability(r)
    const rawMax = maxOrderQty(availability)
    const max = rawMax == null ? null : maxValidQty(rawMax, rules)
    if (max === 0) {
      problems.push({ variantId: line.variantId, kind: 'sold_out' })
      continue
    }
    // la clienta debe saber si su producto pasó a "bajo pedido" (o volvió a haber stock) antes de pedir
    const isBackorder = availability.kind === 'backorder'
    if (isBackorder !== line.expectedBackorder) {
      problems.push(
        isBackorder
          ? { variantId: line.variantId, kind: 'availability_changed', backorderDays: availability.days }
          : { variantId: line.variantId, kind: 'availability_changed', backorderDays: null, maxQty: max ?? undefined },
      )
      continue
    }
    if (max != null && line.qty > max) {
      problems.push({ variantId: line.variantId, kind: 'exceeds_stock', maxQty: max })
      continue
    }
    const { final } = variantPrice(r.product, r.variant, now)
    if (final !== line.expectedUnitPrice) {
      problems.push({ variantId: line.variantId, kind: 'price_changed', newPrice: final })
      continue
    }
    items.push({
      variantId: r.variantId,
      productId: r.productId,
      name: r.productName,
      colorName: r.colorName,
      unitPrice: final,
      qty: line.qty,
      unit: rules.unit,
      lineTotal: lineAmount(final, line.qty, rules.unit),
      backorderDays: availability.kind === 'backorder' ? availability.days : null,
    })
  }

  if (problems.length) return { ok: false, problems }
  return { ok: true, items, subtotal: items.reduce((s, i) => s + i.lineTotal, 0) }
}
