import { randomUUID } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { placeOrder } from '@/lib/orders/place-order'
import { createRateLimiter } from '@/lib/rate-limit'
import type { CreateOrderInput } from '@/lib/orders/types'
import { makeProduct, service } from './helpers'

const now = new Date('2026-12-01T12:00:00Z')
const deps = () => ({ supabase: service(), now, ip: '1.2.3.4', limiter: createRateLimiter(100, 60_000) })

async function input(over: Partial<CreateOrderInput> = {}): Promise<CreateOrderInput> {
  const { variant } = await makeProduct({ stock: 5, precio: 18900 })
  return {
    lines: [{ variantId: variant.id, qty: 2, expectedUnitPrice: 18900, expectedBackorder: false }],
    deliveryType: 'domicilio',
    nombre: 'Laura Pérez',
    celular: '+57 300 123 4567',
    direccion: 'Cra 9 #12-34',
    barrio: 'Novalito',
    aceptaDatos: true,
    idempotencyKey: randomUUID(),
    ...over,
  }
}

describe('placeOrder', () => {
  it('creates the order and returns a WhatsApp link with the message', async () => {
    const r = await placeOrder(await input(), deps())
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.codigo).toMatch(/^A\d+$/)
    expect(r.whatsappUrl.startsWith('https://wa.me/573001234567?text=')).toBe(true)
    const text = decodeURIComponent(r.whatsappUrl.split('text=')[1])
    expect(text).toContain(`Pedido #${r.codigo}`)
    expect(text).toContain('Cel: 300 123 4567')
    const { data } = await service().from('orders').select('celular, subtotal, acepto_datos_at').eq('codigo', r.codigo).single()
    expect(data).toMatchObject({ celular: '3001234567', subtotal: 37800 })
    expect(data!.acepto_datos_at).toBeTruthy()
  })

  it('returns field errors for missing data and no consent', async () => {
    const r = await placeOrder(await input({ celular: '123', direccion: '', aceptaDatos: false, nombre: 'L' }), deps())
    expect(r.ok).toBe(false)
    if (r.ok) return
    expect(Object.keys(r.fieldErrors ?? {}).sort()).toEqual(['aceptaDatos', 'celular', 'direccion', 'nombre'])
  })

  it('requires municipio for corregimiento', async () => {
    const r = await placeOrder(await input({ deliveryType: 'corregimiento', municipio: '' }), deps())
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.fieldErrors).toHaveProperty('municipio')
  })

  it('does not require address for pickup', async () => {
    const r = await placeOrder(await input({ deliveryType: 'recogida', direccion: '', barrio: '' }), deps())
    expect(r.ok).toBe(true)
  })

  it('returns cart problems and creates nothing when the price changed', async () => {
    const i = await input()
    i.lines[0].expectedUnitPrice = 15000
    const before = await service().from('orders').select('*', { count: 'exact', head: true })
    const r = await placeOrder(i, deps())
    const after = await service().from('orders').select('*', { count: 'exact', head: true })
    expect(r).toEqual({ ok: false, problems: [{ variantId: i.lines[0].variantId, kind: 'price_changed', newPrice: 18900 }] })
    expect(after.count).toBe(before.count)
  })

  it('same idempotency key returns the same order', async () => {
    const i = await input()
    const a = await placeOrder(i, deps())
    const b = await placeOrder(i, deps())
    expect(a.ok && b.ok && a.codigo === b.codigo).toBe(true)
  })

  it('rate limits by phone', async () => {
    const d = { ...deps(), limiter: createRateLimiter(1, 60_000) }
    expect((await placeOrder(await input(), d)).ok).toBe(true)
    const r = await placeOrder(await input(), d)
    expect(r).toMatchObject({ ok: false, error: 'Hiciste muchos pedidos seguidos. Intenta de nuevo en unos minutos.' })
  })
})
