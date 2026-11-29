import { describe, expect, it } from 'vitest'
import { validateCart } from './validate-cart'
import type { VariantRow } from './types'

const now = new Date('2026-12-01T12:00:00Z')
const product = { precio: 18900, descuento_pct: null, descuento_desde: null, descuento_hasta: null }

const row = (over: Partial<VariantRow> = {}): VariantRow => ({
  variantId: 'v1',
  productId: 'p1',
  productName: 'Cabello Jumbo Premium',
  colorName: '1B',
  activo: true,
  stock: 10,
  dias_entrega: null,
  product,
  variant: { precio: null },
  ...over,
})

describe('validateCart', () => {
  it('prices a valid cart and computes the subtotal', () => {
    const rows = [row(), row({ variantId: 'v2', productId: 'p2', productName: 'Gel Edge Control', colorName: null, product: { ...product, precio: 15900 } })]
    const r = validateCart(
      [
        { variantId: 'v1', qty: 3, expectedUnitPrice: 18900, expectedBackorder: false },
        { variantId: 'v2', qty: 1, expectedUnitPrice: 15900, expectedBackorder: false },
      ],
      rows,
      now,
    )
    expect(r).toEqual({
      ok: true,
      subtotal: 72600,
      items: [
        { variantId: 'v1', productId: 'p1', name: 'Cabello Jumbo Premium', colorName: '1B', unitPrice: 18900, qty: 3, lineTotal: 56700, backorderDays: null },
        { variantId: 'v2', productId: 'p2', name: 'Gel Edge Control', colorName: null, unitPrice: 15900, qty: 1, lineTotal: 15900, backorderDays: null },
      ],
    })
  })

  it('rejects quantities above stock', () => {
    expect(validateCart([{ variantId: 'v1', qty: 3, expectedUnitPrice: 18900, expectedBackorder: false }], [row({ stock: 2 })], now)).toEqual({
      ok: false,
      problems: [{ variantId: 'v1', kind: 'exceeds_stock', maxQty: 2 }],
    })
  })

  it('reports a changed price with the new price', () => {
    expect(validateCart([{ variantId: 'v1', qty: 1, expectedUnitPrice: 17000, expectedBackorder: false }], [row()], now)).toEqual({
      ok: false,
      problems: [{ variantId: 'v1', kind: 'price_changed', newPrice: 18900 }],
    })
  })

  it('reports inactive and missing variants', () => {
    const r = validateCart(
      [
        { variantId: 'v1', qty: 1, expectedUnitPrice: 18900, expectedBackorder: false },
        { variantId: 'zz', qty: 1, expectedUnitPrice: 1, expectedBackorder: false },
      ],
      [row({ activo: false })],
      now,
    )
    expect(r).toEqual({ ok: false, problems: [{ variantId: 'v1', kind: 'inactive' }, { variantId: 'zz', kind: 'not_found' }] })
  })

  it('reports sold out variants without lead days', () => {
    expect(validateCart([{ variantId: 'v1', qty: 1, expectedUnitPrice: 18900, expectedBackorder: false }], [row({ stock: 0 })], now)).toEqual({
      ok: false,
      problems: [{ variantId: 'v1', kind: 'sold_out' }],
    })
  })

  it('allows backorder without cap and marks lead days', () => {
    const r = validateCart([{ variantId: 'v1', qty: 10, expectedUnitPrice: 18900, expectedBackorder: true }], [row({ stock: 0, dias_entrega: 5 })], now)
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.items[0]).toMatchObject({ qty: 10, backorderDays: 5, lineTotal: 189000 })
  })

  it('reports when an in-stock line became backorder', () => {
    expect(validateCart([{ variantId: 'v1', qty: 2, expectedUnitPrice: 18900, expectedBackorder: false }], [row({ stock: 0, dias_entrega: 5 })], now)).toEqual({
      ok: false,
      problems: [{ variantId: 'v1', kind: 'availability_changed', backorderDays: 5 }],
    })
  })

  it('reports when a backorder line is back in stock (with its new cap)', () => {
    expect(validateCart([{ variantId: 'v1', qty: 2, expectedUnitPrice: 18900, expectedBackorder: true }], [row({ stock: 4 })], now)).toEqual({
      ok: false,
      problems: [{ variantId: 'v1', kind: 'availability_changed', backorderDays: null, maxQty: 4 }],
    })
  })

  it('rejects an empty cart and non-positive quantities', () => {
    expect(validateCart([], [], now).ok).toBe(false)
    expect(validateCart([{ variantId: 'v1', qty: 0, expectedUnitPrice: 18900, expectedBackorder: false }], [row()], now).ok).toBe(false)
  })
})
