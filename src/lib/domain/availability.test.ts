import { describe, expect, it } from 'vitest'
import { availabilityLabel, getAvailability, maxOrderQty } from './availability'

describe('availability', () => {
  it('derives availability from stock and lead days', () => {
    expect(getAvailability({ stock: 12, dias_entrega: null })).toEqual({ kind: 'in_stock', stock: 12 })
    expect(getAvailability({ stock: 3, dias_entrega: 5 })).toEqual({ kind: 'in_stock', stock: 3 })
    expect(getAvailability({ stock: 0, dias_entrega: 5 })).toEqual({ kind: 'backorder', days: 5 })
    expect(getAvailability({ stock: 0, dias_entrega: null })).toEqual({ kind: 'sold_out' })
  })
  it('caps order quantity at stock; backorder has no cap; sold out cannot order', () => {
    expect(maxOrderQty({ kind: 'in_stock', stock: 2 })).toBe(2)
    expect(maxOrderQty({ kind: 'backorder', days: 5 })).toBeNull()
    expect(maxOrderQty({ kind: 'sold_out' })).toBe(0)
  })
  it('labels availability in Spanish', () => {
    expect(availabilityLabel({ kind: 'in_stock', stock: 3 })).toBe('Disponible hoy · quedan 3')
    expect(availabilityLabel({ kind: 'in_stock', stock: 10 })).toBe('Disponible hoy · quedan 10')
    expect(availabilityLabel({ kind: 'in_stock', stock: 12 })).toBe('Disponible hoy')
    expect(availabilityLabel({ kind: 'backorder', days: 5 })).toBe('Llega en 5 días')
    expect(availabilityLabel({ kind: 'backorder', days: 1 })).toBe('Llega en 1 día')
    expect(availabilityLabel({ kind: 'sold_out' })).toBe('Agotado')
  })
})
