import { describe, expect, it } from 'vitest'
import { discountPct, listPrice, withinCap } from './customer-price'

const now = new Date('2026-11-29T15:00:00Z')
const prod = (over = {}) => ({ precio: 18900, descuento_pct: null, descuento_desde: null, descuento_hasta: null, precio_peinadora: null, precio_mayorista: null, ...over })

describe('listPrice', () => {
  it('public uses the store rule', () => expect(listPrice('publico', prod({ descuento_pct: 10 }), { precio: null }, now)).toBe(17000))
  it('peinadora uses the special price', () => expect(listPrice('peinadora', prod({ precio_peinadora: 15000 }), { precio: null }, now)).toBe(15000))
  it('mayorista without special price falls back to public with its discount', () =>
    expect(listPrice('mayorista', prod({ descuento_pct: 10 }), { precio: null }, now)).toBe(17000))
  it('date discount does not apply to special prices', () =>
    expect(listPrice('peinadora', prod({ precio_peinadora: 15000, descuento_pct: 50 }), { precio: null }, now)).toBe(15000))
  it('public uses the variant price override', () => expect(listPrice('publico', prod(), { precio: 22000 }, now)).toBe(22000))
})

describe('discount cap', () => {
  it('computes the discount % with 2 decimals', () => {
    expect(discountPct(15000, 12000)).toBe(20)
    expect(discountPct(15000, 11900)).toBe(20.67)
    expect(discountPct(15000, 16000)).toBe(0)
  })
  it('seller within cap', () => expect(withinCap(15000, 12000, 'vendedor', 20)).toBe(true))
  it('seller over cap', () => expect(withinCap(15000, 11900, 'vendedor', 20)).toBe(false))
  it('admin has no cap', () => expect(withinCap(15000, 1, 'admin', 20)).toBe(true))
  it('nobody sells below zero', () => expect(withinCap(15000, -1, 'admin', 20)).toBe(false))
})
