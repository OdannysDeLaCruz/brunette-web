import { describe, expect, it } from 'vitest'
import { activeDiscountPct, cardPrice, variantPrice } from './pricing'

const now = new Date('2026-12-01T12:00:00Z')
const p = { precio: 24500, descuento_pct: 15, descuento_desde: null, descuento_hasta: '2026-12-31' }

describe('pricing', () => {
  it('applies the active discount and rounds to the hundred', () => {
    expect(variantPrice(p, { precio: null }, now)).toEqual({ final: 20800, original: 24500, pct: 15 })
  })
  it('does not round the price per gram (the line total is rounded instead)', () => {
    const g = { precio: 80, descuento_pct: 15, descuento_desde: null, descuento_hasta: null, unidad: 'gramo' as const }
    expect(variantPrice(g, { precio: null }, now)).toEqual({ final: 68, original: 80, pct: 15 })
  })

  it('uses the variant own price when present', () => {
    expect(variantPrice({ ...p, descuento_pct: null }, { precio: 22000 }, now)).toEqual({ final: 22000, original: 22000, pct: 0 })
  })
  it('keeps the discount until the end of the last day in Bogotá', () => {
    expect(activeDiscountPct(p, new Date('2027-01-01T04:30:00Z'))).toBe(15)
    expect(activeDiscountPct(p, new Date('2027-01-01T05:30:00Z'))).toBe(0)
  })
  it('does not apply a discount before its start date', () => {
    expect(activeDiscountPct({ ...p, descuento_desde: '2026-12-10' }, now)).toBe(0)
  })
  it('treats null or zero pct as no discount', () => {
    expect(activeDiscountPct({ ...p, descuento_pct: null }, now)).toBe(0)
    expect(activeDiscountPct({ ...p, descuento_pct: 0 }, now)).toBe(0)
  })
  it('card shows the lowest final price and flags "desde" when variants differ', () => {
    expect(cardPrice({ ...p, descuento_pct: null }, [{ precio: null }, { precio: 22000 }], now)).toEqual({ final: 22000, original: 22000, pct: 0, desde: true })
  })
  it('card without differing prices has desde=false', () => {
    expect(cardPrice(p, [{ precio: null }, { precio: null }], now)).toEqual({ final: 20800, original: 24500, pct: 15, desde: false })
  })
})
