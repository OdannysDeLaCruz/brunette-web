import { beforeEach, describe, expect, it } from 'vitest'
import { cartCount, cartSubtotal, useCart, type CartLine } from './store'

const base: Omit<CartLine, 'qty'> = {
  variantId: 'v1',
  productId: 'p1',
  slug: 'cabello-jumbo-premium',
  name: 'Cabello Jumbo Premium',
  colorName: '1B',
  imageUrl: null,
  unitPrice: 18900,
  maxQty: 2,
  backorderDays: null,
}

const lines = () => useCart.getState().lines

describe('cart store', () => {
  beforeEach(() => useCart.getState().clear())

  it('caps quantity at maxQty when adding', () => {
    expect(useCart.getState().addLine(base, 3)).toEqual({ added: 2, capped: true })
    expect(lines()[0].qty).toBe(2)
    expect(useCart.getState().addLine(base, 1)).toEqual({ added: 0, capped: true })
    expect(lines()[0].qty).toBe(2)
  })

  it('does not cap backorder lines (maxQty null)', () => {
    expect(useCart.getState().addLine({ ...base, maxQty: null, backorderDays: 5 }, 30)).toEqual({ added: 30, capped: false })
    expect(lines()[0].qty).toBe(30)
  })

  it('setQty caps too and removes the line at 0', () => {
    useCart.getState().addLine(base, 1)
    useCart.getState().setQty('v1', 9)
    expect(lines()[0].qty).toBe(2)
    useCart.getState().setQty('v1', 0)
    expect(lines()).toHaveLength(0)
  })

  it('applies server corrections', () => {
    useCart.getState().addLine({ ...base, maxQty: 5 }, 3)
    useCart.getState().addLine({ ...base, variantId: 'v2', maxQty: null }, 1)
    useCart.getState().addLine({ ...base, variantId: 'v3' }, 1)
    useCart.getState().applyServerCorrections([
      { variantId: 'v1', kind: 'exceeds_stock', maxQty: 1 },
      { variantId: 'v2', kind: 'price_changed', newPrice: 21000 },
      { variantId: 'v3', kind: 'inactive' },
    ])
    const [v1, v2] = lines()
    expect(lines()).toHaveLength(2)
    expect(v1).toMatchObject({ variantId: 'v1', qty: 1, maxQty: 1 })
    expect(v2).toMatchObject({ variantId: 'v2', unitPrice: 21000 })
  })

  it('availability_changed updates backorder days and cap', () => {
    useCart.getState().addLine({ ...base, maxQty: 10 }, 2)
    useCart.getState().applyServerCorrections([{ variantId: 'v1', kind: 'availability_changed', backorderDays: 5 }])
    expect(lines()[0]).toMatchObject({ qty: 2, backorderDays: 5, maxQty: null })
    useCart.getState().applyServerCorrections([{ variantId: 'v1', kind: 'availability_changed', backorderDays: null, maxQty: 1 }])
    expect(lines()[0]).toMatchObject({ qty: 1, backorderDays: null, maxQty: 1 })
  })

  it('exceeds_stock clears a stale backorder mark', () => {
    useCart.getState().addLine({ ...base, maxQty: null, backorderDays: 5 }, 3)
    useCart.getState().applyServerCorrections([{ variantId: 'v1', kind: 'exceeds_stock', maxQty: 2 }])
    expect(lines()[0]).toMatchObject({ qty: 2, maxQty: 2, backorderDays: null })
  })

  it('removes sold out and not found lines on correction', () => {
    useCart.getState().addLine(base, 1)
    useCart.getState().addLine({ ...base, variantId: 'v2' }, 1)
    useCart.getState().applyServerCorrections([
      { variantId: 'v1', kind: 'sold_out' },
      { variantId: 'v2', kind: 'not_found' },
    ])
    expect(lines()).toHaveLength(0)
  })

  describe('sold by weight', () => {
    const gram = { ...base, variantId: 'g1', name: 'Pelo Pesado', unitPrice: 80, maxQty: 2350, unit: 'gramo' as const, min: 100, step: 50 }
    it('adds the minimum and moves in 50 g steps', () => {
      useCart.getState().addLine(gram, 100)
      expect(lines()[0].qty).toBe(100)
      useCart.getState().setQty('g1', 150)
      expect(lines()[0].qty).toBe(150)
      useCart.getState().setQty('g1', 170)
      expect(lines()[0].qty).toBe(150)
    })
    it('going under the minimum removes the line', () => {
      useCart.getState().addLine(gram, 100)
      useCart.getState().setQty('g1', 50)
      expect(lines()).toHaveLength(0)
    })
    it('caps at the biggest valid quantity in stock', () => {
      useCart.getState().addLine({ ...gram, maxQty: 330 }, 500)
      expect(lines()[0].qty).toBe(300)
    })
    it('subtotal uses grams × price per gram and counts the line once', () => {
      useCart.getState().addLine(gram, 150)
      useCart.getState().addLine({ ...base, maxQty: null }, 2)
      expect(cartSubtotal(lines())).toBe(12000 + 37800)
      expect(cartCount(lines())).toBe(3)
    })
  })

  it('computes subtotal', () => {
    useCart.getState().addLine({ ...base, maxQty: null }, 3)
    useCart.getState().addLine({ ...base, variantId: 'v2', unitPrice: 15900, maxQty: null }, 1)
    expect(cartSubtotal(lines())).toBe(72600)
  })
})
