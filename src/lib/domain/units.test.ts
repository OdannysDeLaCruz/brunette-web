import { describe, expect, it } from 'vitest'
import { clampQty, formatQty, isValidQty, lineAmount, maxValidQty, type QtyRules } from './units'

const gram: QtyRules = { unit: 'gramo', min: 100, step: 50 }
const unit: QtyRules = { unit: 'unidad', min: 1, step: 1 }

describe('lineAmount', () => {
  it('multiplies price per gram by grams', () => {
    expect(lineAmount(80, 100, 'gramo')).toBe(8000)
    expect(lineAmount(80, 150, 'gramo')).toBe(12000)
  })
  it('rounds the discounted gram line to the hundred (not the price per gram)', () => {
    expect(lineAmount(80 * 0.87, 150, 'gramo')).toBe(10400) // 10.440 → 10.400
  })
  it('keeps unit lines as price × quantity', () => {
    expect(lineAmount(18900, 3, 'unidad')).toBe(56700)
  })
})

describe('quantity rules', () => {
  it('accepts the minimum and steps of 50 g', () => {
    expect(isValidQty(100, gram)).toBe(true)
    expect(isValidQty(150, gram)).toBe(true)
    expect(isValidQty(50, gram)).toBe(false)
    expect(isValidQty(120, gram)).toBe(false)
    expect(isValidQty(3, unit)).toBe(true)
  })
  it('the biggest valid quantity fits the stock', () => {
    expect(maxValidQty(2350, gram)).toBe(2350)
    expect(maxValidQty(2330, gram)).toBe(2300)
    expect(maxValidQty(90, gram)).toBe(0)
    expect(maxValidQty(7, unit)).toBe(7)
  })
  it('clamps any number to a valid quantity', () => {
    expect(clampQty(130, gram, null)).toBe(100)
    expect(clampQty(40, gram, null)).toBe(100)
    expect(clampQty(900, gram, 330)).toBe(300)
  })
  it('formats quantities with their unit', () => {
    expect(formatQty(150, 'gramo')).toBe('150 g')
    expect(formatQty(2350, 'gramo')).toBe('2.350 g')
    expect(formatQty(3, 'unidad')).toBe('3')
  })
})
