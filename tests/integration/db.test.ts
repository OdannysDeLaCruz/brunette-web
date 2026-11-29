import { describe, expect, it } from 'vitest'
import { adminClient, anon, makeProduct, orderPayload, service } from './helpers'

async function stockOf(variantId: string) {
  const { data } = await service().from('product_variants').select('stock').eq('id', variantId).single()
  return data!.stock as number
}

async function createOrder(payload: ReturnType<typeof orderPayload>) {
  const { data, error } = await service().rpc('create_order', { payload })
  if (error) throw error
  return data[0] as { codigo: string; token: string }
}

async function orderId(codigo: string) {
  const { data } = await service().from('orders').select('id').eq('codigo', codigo).single()
  return data!.id as string
}

describe('RLS', () => {
  it('anon reads active products but not inactive ones', async () => {
    const active = await makeProduct({ stock: 1 })
    const inactive = await makeProduct({ stock: 1, activo: false })
    const { data } = await anon().from('products').select('id').in('id', [active.product.id, inactive.product.id])
    expect(data!.map((r) => r.id)).toEqual([active.product.id])
  })

  it('anon cannot read or insert orders', async () => {
    const { product, variant } = await makeProduct({ stock: 5 })
    await createOrder(orderPayload([{ product_id: product.id, variant_id: variant.id, cantidad: 1 }]))
    const { data } = await anon().from('orders').select('id')
    expect(data).toEqual([])
    const { error } = await anon().from('orders').insert({ idempotency_key: 'x', nombre: 'x', celular: 'x', tipo_entrega: 'recogida', subtotal: 1, acepto_datos_at: new Date().toISOString() })
    expect(error).not.toBeNull()
  })

  it('anon cannot call create_order', async () => {
    const { error } = await anon().rpc('create_order', { payload: {} })
    expect(error).not.toBeNull()
  })
})

describe('create_order', () => {
  it('is idempotent and returns a readable code and a 32-hex token', async () => {
    const { product, variant } = await makeProduct({ stock: 5 })
    const payload = orderPayload([{ product_id: product.id, variant_id: variant.id, cantidad: 2 }])
    const { count: before } = await service().from('orders').select('*', { count: 'exact', head: true })
    const a = await createOrder(payload)
    const b = await createOrder(payload)
    const { count: after } = await service().from('orders').select('*', { count: 'exact', head: true })
    expect(b.codigo).toBe(a.codigo)
    expect(after! - before!).toBe(1)
    expect(a.codigo).toMatch(/^A\d{4,}$/)
    expect(a.token).toMatch(/^[0-9a-f]{32}$/)
  })
})

describe('set_order_status', () => {
  it('confirm decrements stock and cancel restores it', async () => {
    const admin = await adminClient()
    const { product, variant } = await makeProduct({ stock: 12 })
    const o = await createOrder(orderPayload([{ product_id: product.id, variant_id: variant.id, cantidad: 3 }]))
    const id = await orderId(o.codigo)
    const { data: r1 } = await admin.rpc('set_order_status', { p_order: id, p_status: 'confirmado' })
    expect(r1.ok).toBe(true)
    expect(await stockOf(variant.id)).toBe(9)
    const { data: r2 } = await admin.rpc('set_order_status', { p_order: id, p_status: 'cancelado' })
    expect(r2.ok).toBe(true)
    expect(await stockOf(variant.id)).toBe(12)
  })

  it('backorder items do not touch stock', async () => {
    const admin = await adminClient()
    const { product, variant } = await makeProduct({ stock: 0, dias_entrega: 5 })
    const o = await createOrder(orderPayload([{ product_id: product.id, variant_id: variant.id, cantidad: 4, bajo_pedido: true }]))
    const { data } = await admin.rpc('set_order_status', { p_order: await orderId(o.codigo), p_status: 'confirmado' })
    expect(data.ok).toBe(true)
    expect(await stockOf(variant.id)).toBe(0)
  })

  it('reports shortage without changing anything, and force confirms down to zero', async () => {
    const admin = await adminClient()
    const { product, variant } = await makeProduct({ stock: 2 })
    const o = await createOrder(orderPayload([{ product_id: product.id, variant_id: variant.id, cantidad: 3 }]))
    const id = await orderId(o.codigo)
    const { data } = await admin.rpc('set_order_status', { p_order: id, p_status: 'confirmado' })
    expect(data.ok).toBe(false)
    expect(data.shortages).toHaveLength(1)
    expect(data.shortages[0]).toMatchObject({ pedido: 3, stock: 2 })
    expect(await stockOf(variant.id)).toBe(2)
    const { data: estado } = await service().from('orders').select('estado').eq('id', id).single()
    expect(estado!.estado).toBe('nuevo')

    const { data: forced } = await admin.rpc('set_order_status', { p_order: id, p_status: 'confirmado', p_force: true })
    expect(forced.ok).toBe(true)
    expect(await stockOf(variant.id)).toBe(0)
    await admin.rpc('set_order_status', { p_order: id, p_status: 'cancelado' })
    expect(await stockOf(variant.id)).toBe(2)
  })

  it('rejects invalid transitions', async () => {
    const admin = await adminClient()
    const { product, variant } = await makeProduct({ stock: 2 })
    const o = await createOrder(orderPayload([{ product_id: product.id, variant_id: variant.id, cantidad: 1 }]))
    const { data } = await admin.rpc('set_order_status', { p_order: await orderId(o.codigo), p_status: 'entregado' })
    expect(data.ok).toBe(false)
    expect(data.error).toBe('invalid_transition')
  })

  it('is forbidden for non-admin users', async () => {
    const { product, variant } = await makeProduct({ stock: 2 })
    const o = await createOrder(orderPayload([{ product_id: product.id, variant_id: variant.id, cantidad: 1 }]))
    const { error } = await anon().rpc('set_order_status', { p_order: await orderId(o.codigo), p_status: 'confirmado' })
    expect(error).not.toBeNull()
  })
})

describe('search_products (seed data)', () => {
  const names = async (q: string) => {
    const { data, error } = await anon().rpc('search_products', { q })
    if (error) throw error
    return (data as { nombre: string }[]).map((p) => p.nombre)
  }
  it('finds braiding hair by category word in singular', async () => {
    expect(await names('trenza')).toContain('Cabello Jumbo Premium')
  })
  it('matches multiple words across name and color code', async () => {
    expect(await names('jumbo 1b')).toContain('Cabello Jumbo Premium')
  })
  it('ignores accents in the query', async () => {
    const r = await names('maquíllaje')
    expect(r.length).toBeGreaterThan(0)
    expect(r).toContain('Base Mate Larga Duración')
  })
  it('tolerates a small typo', async () => {
    expect(await names('jumbbo')).toContain('Cabello Jumbo Premium')
  })
})
