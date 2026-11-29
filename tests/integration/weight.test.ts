import { randomUUID } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { fetchPublicOrder } from '@/lib/orders/public'
import { adminClient, anon, service } from './helpers'

async function gramProduct(stock: number) {
  const s = service()
  const slug = `pelo-${randomUUID()}`
  const { data: p, error } = await s.from('products').insert({ nombre: 'Pelo pesado test', slug, precio: 80, unidad: 'gramo', minimo: 100, salto: 50 }).select().single()
  if (error) throw error
  const { data: v } = await s.from('product_variants').insert({ product_id: p.id, nombre_color: 'Negro', codigo_color: '1B', stock }).select().single()
  return { product: p, variant: v! }
}

describe('products sold by weight', () => {
  it('stores unit, minimum and step', async () => {
    const { product } = await gramProduct(2350)
    const { data } = await anon().from('products').select('unidad, minimo, salto, precio').eq('id', product.id).single()
    expect(data).toEqual({ unidad: 'gramo', minimo: 100, salto: 50, precio: 80 })
  })

  it('an order of 150 g keeps the unit and confirming takes 150 g from stock', async () => {
    const admin = await adminClient()
    const { product, variant } = await gramProduct(2350)
    const payload = {
      idempotency_key: randomUUID(), nombre: 'Ana', celular: '3001234567', tipo_entrega: 'recogida', subtotal: 12000, envio_gratis: false,
      items: [{ product_id: product.id, variant_id: variant.id, nombre: 'Pelo pesado test', color: '1B', precio_unitario: 80, cantidad: 150, unidad: 'gramo', bajo_pedido: false, dias_entrega: '' }],
    }
    const { data } = await service().rpc('create_order', { payload })
    const o = await fetchPublicOrder(service(), data![0].token)
    expect(o!.items[0]).toMatchObject({ qty: 150, unit: 'gramo', lineTotal: 12000 })
    const { data: ord } = await service().from('orders').select('id').eq('codigo', data![0].codigo).single()
    await admin.rpc('set_order_status', { p_order: ord!.id, p_status: 'confirmado' })
    const { data: v } = await service().from('product_variants').select('stock').eq('id', variant.id).single()
    expect(v!.stock).toBe(2200)
  })

  it('keeps a fractional discounted price per gram', async () => {
    const { product, variant } = await gramProduct(500)
    const payload = {
      idempotency_key: randomUUID(), nombre: 'Ana', celular: '3001234567', tipo_entrega: 'recogida', subtotal: 10400, envio_gratis: false,
      items: [{ product_id: product.id, variant_id: variant.id, nombre: 'x', color: '', precio_unitario: 69.6, cantidad: 150, unidad: 'gramo', bajo_pedido: false, dias_entrega: '' }],
    }
    const { data } = await service().rpc('create_order', { payload })
    const o = await fetchPublicOrder(service(), data![0].token)
    expect(o!.items[0].lineTotal).toBe(10400)
  })
})

describe('placeOrder for weight products', () => {
  it('creates a 150 g order with a WhatsApp line in grams', async () => {
    const { placeOrder } = await import('@/lib/orders/place-order')
    const { createRateLimiter } = await import('@/lib/rate-limit')
    const { variant } = await gramProduct(2350)
    const r = await placeOrder(
      {
        lines: [{ variantId: variant.id, qty: 150, expectedUnitPrice: 80, expectedBackorder: false }],
        deliveryType: 'recogida',
        nombre: 'Ana',
        celular: '3001234567',
        aceptaDatos: true,
        idempotencyKey: randomUUID(),
      },
      { supabase: service(), now: new Date('2026-12-01T12:00:00Z'), ip: 'x', limiter: createRateLimiter(100, 60000) },
    )
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(decodeURIComponent(r.whatsappUrl)).toContain('• 150 g × Pelo pesado test — 1B — $12.000')
    const { data } = await service().from('orders').select('subtotal, order_items(cantidad, unidad)').eq('codigo', r.codigo).single()
    expect(data).toMatchObject({ subtotal: 12000, order_items: [{ cantidad: 150, unidad: 'gramo' }] })
  })

  it('rejects 120 g', async () => {
    const { placeOrder } = await import('@/lib/orders/place-order')
    const { createRateLimiter } = await import('@/lib/rate-limit')
    const { variant } = await gramProduct(2350)
    const r = await placeOrder(
      { lines: [{ variantId: variant.id, qty: 120, expectedUnitPrice: 80, expectedBackorder: false }], deliveryType: 'recogida', nombre: 'Ana', celular: '3001234567', aceptaDatos: true, idempotencyKey: randomUUID() },
      { supabase: service(), now: new Date(), ip: 'y', limiter: createRateLimiter(100, 60000) },
    )
    expect(r).toEqual({ ok: false, problems: [{ variantId: variant.id, kind: 'invalid_qty' }] })
  })
})
