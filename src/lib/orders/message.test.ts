import { describe, expect, it } from 'vitest'
import { buildWhatsAppMessage, whatsappUrl } from './message'
import type { OrderForMessage } from './types'

const order: OrderForMessage = {
  codigo: 'A1023',
  items: [
    { variantId: 'v1', productId: 'p1', name: 'Cabello Jumbo Premium', colorName: '1B', unitPrice: 18900, qty: 3, lineTotal: 56700, backorderDays: null },
    { variantId: 'v2', productId: 'p2', name: 'Gel Edge Control', colorName: null, unitPrice: 15900, qty: 1, lineTotal: 15900, backorderDays: null },
  ],
  subtotal: 72600,
  deliveryType: 'domicilio',
  freeDelivery: false,
  nombre: 'Laura Pérez',
  celular: '3000000000',
  direccion: 'Cra 9 #12-34',
  barrio: 'Novalito',
  notas: 'Timbre dañado, llamar',
}

describe('buildWhatsAppMessage', () => {
  it('matches the spec example for home delivery', () => {
    expect(buildWhatsAppMessage(order)).toBe(
      [
        '¡Hola! Quiero hacer este pedido 🛍️',
        'Pedido #A1023',
        '',
        '• 3 × Cabello Jumbo Premium — 1B — $56.700',
        '• 1 × Gel Edge Control — $15.900',
        '',
        'Subtotal: $72.600',
        'Entrega: Domicilio en Valledupar (valor por confirmar)',
        'Dirección: Cra 9 #12-34, Barrio Novalito',
        'Nombre: Laura Pérez · Cel: 300 000 0000',
        'Notas: Timbre dañado, llamar',
      ].join('\n'),
    )
  })

  it('pickup has no address line', () => {
    const m = buildWhatsAppMessage({ ...order, deliveryType: 'recogida', direccion: undefined, barrio: undefined })
    expect(m).toContain('Entrega: Recojo en tienda')
    expect(m).not.toContain('Dirección:')
  })

  it('corregimiento is flagged as shipping to quote', () => {
    const m = buildWhatsAppMessage({ ...order, deliveryType: 'corregimiento', municipio: 'La Paz', barrio: undefined })
    expect(m).toContain('Entrega: ENVÍO POR COTIZAR — Municipio/corregimiento: La Paz')
    expect(m).toContain('Dirección: Cra 9 #12-34')
  })

  it('marks backorder items', () => {
    const m = buildWhatsAppMessage({ ...order, items: [{ ...order.items[0], backorderDays: 5 }] })
    expect(m).toContain('• 3 × Cabello Jumbo Premium — 1B — $56.700 (bajo pedido, llega en 5 días)')
  })

  it('shows grams for products sold by weight', () => {
    const m = buildWhatsAppMessage({ ...order, items: [{ variantId: 'v9', productId: 'p9', name: 'Pelo Pesado', colorName: '1B', unitPrice: 80, qty: 150, unit: 'gramo', lineTotal: 12000, backorderDays: null }] })
    expect(m).toContain('• 150 g × Pelo Pesado — 1B — $12.000')
  })

  it('free delivery is stated', () => {
    expect(buildWhatsAppMessage({ ...order, freeDelivery: true })).toContain('Entrega: Domicilio en Valledupar (¡gratis!)')
  })

  it('omits the notes line when there are no notes', () => {
    expect(buildWhatsAppMessage({ ...order, notas: '' })).not.toContain('Notas:')
  })
})

describe('whatsappUrl', () => {
  it('builds a wa.me link with country code and encoded text', () => {
    expect(whatsappUrl('3001234567', 'Hola #1')).toBe('https://wa.me/573001234567?text=Hola%20%231')
  })
})
