import { describe, expect, it } from 'vitest'
import { freeDeliveryStatus, totalLabel } from './delivery'

describe('freeDeliveryStatus', () => {
  it('threshold mode below threshold shows bar with remaining', () => {
    expect(freeDeliveryStatus({ mode: 'threshold', threshold: 150000 }, 130000)).toEqual({ applies: false, showBar: true, remaining: 20000, progress: 130000 / 150000 })
  })
  it('threshold reached applies', () => {
    const s = freeDeliveryStatus({ mode: 'threshold', threshold: 150000 }, 150000)
    expect(s.applies).toBe(true)
    expect(s.remaining).toBe(0)
    expect(s.progress).toBe(1)
  })
  it('always mode applies without bar', () => {
    const s = freeDeliveryStatus({ mode: 'always', threshold: null }, 1)
    expect(s.applies).toBe(true)
    expect(s.showBar).toBe(false)
  })
  it('off mode never applies', () => {
    expect(freeDeliveryStatus({ mode: 'off', threshold: null }, 999999)).toEqual({ applies: false, showBar: false, remaining: 0, progress: 0 })
  })
  it('threshold mode without a threshold behaves as off', () => {
    expect(freeDeliveryStatus({ mode: 'threshold', threshold: null }, 5).applies).toBe(false)
  })
})

describe('totalLabel', () => {
  it('labels the total per delivery type', () => {
    expect(totalLabel('domicilio', 72600, false)).toBe('Subtotal $72.600 + domicilio')
    expect(totalLabel('corregimiento', 72600, false)).toBe('Subtotal $72.600 + envío por cotizar')
    expect(totalLabel('corregimiento', 72600, true)).toBe('Subtotal $72.600 + envío por cotizar')
    expect(totalLabel('recogida', 72600, false)).toBe('Total $72.600')
    expect(totalLabel('domicilio', 72600, true)).toBe('Total $72.600')
  })
})
