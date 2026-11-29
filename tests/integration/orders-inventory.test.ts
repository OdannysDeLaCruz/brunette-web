import { randomUUID } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { beforeEach, describe, expect, it } from 'vitest'
import { adminClient, closeAnyOpenCash, makeProduct, orderPayload, sellerClient, service } from './helpers'

beforeEach(closeAnyOpenCash)

const entry = (c: SupabaseClient, variant_id: string, cantidad: number, costo_unitario: number) =>
  c.rpc('inventory_entry', { payload: { idempotency_key: randomUUID(), items: [{ variant_id, cantidad, costo_unitario }] } })

async function order(items: Parameters<typeof orderPayload>[0]) {
  const { data, error } = await service().rpc('create_order', { payload: orderPayload(items) })
  if (error) throw error
  const { data: o } = await service().from('orders').select('id').eq('codigo', data[0].codigo).single()
  return o!.id as string
}
const movements = async (variantId: string, tipos: string[]) =>
  ((await service().from('inventory_movements').select('tipo, cantidad, costo_unitario').eq('variant_id', variantId).in('tipo', tipos).order('created_at')).data ?? []).map((m) => [
    m.tipo,
    m.cantidad,
    m.costo_unitario === null ? null : Number(m.costo_unitario),
  ])
const itemCost = async (orderId: string) => {
  const { data } = await service().from('order_items').select('costo_unitario, cantidad_descontada').eq('order_id', orderId).single()
  return { costo: data!.costo_unitario === null ? null : Number(data!.costo_unitario), descontada: data!.cantidad_descontada }
}
const stockAndSum = async (variantId: string) => {
  const { data: v } = await service().from('product_variants').select('stock').eq('id', variantId).single()
  const { data: m } = await service().from('inventory_movements').select('cantidad').eq('variant_id', variantId)
  return [v!.stock, (m ?? []).reduce((a, x) => a + x.cantidad, 0)]
}

describe('online orders and inventory', () => {
  it('confirm writes a sale movement with the cost; cancel returns it at the same cost', async () => {
    const a = await adminClient()
    const { product, variant } = await makeProduct({ stock: 0 })
    await entry(a, variant.id, 10, 2000)
    const id = await order([{ product_id: product.id, variant_id: variant.id, cantidad: 3 }])
    expect((await a.rpc('set_order_status', { p_order: id, p_status: 'confirmado' })).data).toMatchObject({ ok: true })
    expect(await itemCost(id)).toEqual({ costo: 2000, descontada: 3 })
    await entry(a, variant.id, 10, 3000) // el costo promedio cambia; la anulación usa el copiado
    await a.rpc('set_order_status', { p_order: id, p_status: 'cancelado' })
    expect(await movements(variant.id, ['venta_online', 'anulacion_online'])).toEqual([
      ['venta_online', -3, 2000],
      ['anulacion_online', 3, 2000],
    ])
    const [stock, sum] = await stockAndSum(variant.id)
    expect(stock).toBe(20)
    expect(sum).toBe(20)
  })

  it('a backorder item cannot be delivered without stock; after an entry it goes out at that cost', async () => {
    const a = await adminClient()
    const { product, variant } = await makeProduct({ stock: 0, dias_entrega: 5 })
    const id = await order([{ product_id: product.id, variant_id: variant.id, cantidad: 2, bajo_pedido: true }])
    await a.rpc('set_order_status', { p_order: id, p_status: 'confirmado' })
    const blocked = await a.rpc('set_order_status', { p_order: id, p_status: 'entregado', p_medio_pago: 'efectivo' })
    expect(blocked.data).toMatchObject({ ok: false, error: 'shortage_on_delivery', shortages: [{ variant_id: variant.id, pedido: 2, stock: 0 }] })
    await entry(a, variant.id, 5, 7000)
    expect((await a.rpc('set_order_status', { p_order: id, p_status: 'entregado', p_medio_pago: 'nequi' })).data).toMatchObject({ ok: true })
    expect(await itemCost(id)).toEqual({ costo: 7000, descontada: 2 })
    const { data: o } = await service().from('orders').select('estado, medio_pago, entregado_at').eq('id', id).single()
    expect(o).toMatchObject({ estado: 'entregado', medio_pago: 'nequi' })
    expect(o!.entregado_at).not.toBeNull()
    expect((await stockAndSum(variant.id))[0]).toBe(3)
  })

  it('confirmed anyway with 2 of 3, delivered after 1 more arrives → weighted line cost', async () => {
    const a = await adminClient()
    const { product, variant } = await makeProduct({ stock: 0 })
    await entry(a, variant.id, 2, 2000)
    const id = await order([{ product_id: product.id, variant_id: variant.id, cantidad: 3 }])
    await a.rpc('set_order_status', { p_order: id, p_status: 'confirmado', p_force: true })
    expect(await itemCost(id)).toEqual({ costo: 2000, descontada: 2 })
    await entry(a, variant.id, 1, 2600)
    expect((await a.rpc('set_order_status', { p_order: id, p_status: 'entregado', p_medio_pago: 'efectivo' })).data).toMatchObject({ ok: true })
    expect(await itemCost(id)).toEqual({ costo: 2200, descontada: 3 })
    const [stock, sum] = await stockAndSum(variant.id)
    expect([stock, sum]).toEqual([0, 0])
  })

  it('delivering requires a payment method', async () => {
    const a = await adminClient()
    const { product, variant } = await makeProduct({ stock: 5 })
    const id = await order([{ product_id: product.id, variant_id: variant.id, cantidad: 1 }])
    await a.rpc('set_order_status', { p_order: id, p_status: 'confirmado' })
    expect((await a.rpc('set_order_status', { p_order: id, p_status: 'entregado' })).data).toMatchObject({ ok: false, error: 'payment_required' })
    expect((await a.rpc('set_order_status', { p_order: id, p_status: 'entregado', p_medio_pago: 'bitcoin' })).data).toMatchObject({ ok: false, error: 'payment_required' })
  })

  it('a cash delivery while the register is open counts in that register', async () => {
    const a = await adminClient()
    const s = await sellerClient()
    await s.rpc('cash_open', { p_base: 10000 })
    const { product, variant } = await makeProduct({ stock: 5 })
    const id = await order([{ product_id: product.id, variant_id: variant.id, cantidad: 2 }])
    await a.rpc('set_order_status', { p_order: id, p_status: 'confirmado' })
    await a.rpc('set_order_status', { p_order: id, p_status: 'entregado', p_medio_pago: 'efectivo' })
    const { data: sum } = await s.rpc('cash_summary')
    expect(sum).toMatchObject({ ventas: { efectivo: 37800 }, efectivo_esperado: 47800 })
    const { data: o } = await service().from('orders').select('cash_session_id').eq('id', id).single()
    expect(o!.cash_session_id).toBe(sum.id)
  })

  it('a delivery with no open register stays outside any register', async () => {
    const a = await adminClient()
    const { product, variant } = await makeProduct({ stock: 5 })
    const id = await order([{ product_id: product.id, variant_id: variant.id, cantidad: 1 }])
    await a.rpc('set_order_status', { p_order: id, p_status: 'confirmado' })
    expect((await a.rpc('set_order_status', { p_order: id, p_status: 'entregado', p_medio_pago: 'efectivo' })).data).toMatchObject({ ok: true })
    const { data: o } = await service().from('orders').select('cash_session_id').eq('id', id).single()
    expect(o!.cash_session_id).toBeNull()
  })

  it('a seller cannot change order status', async () => {
    const s = await sellerClient()
    const { product, variant } = await makeProduct({ stock: 5 })
    const id = await order([{ product_id: product.id, variant_id: variant.id, cantidad: 1 }])
    expect((await s.rpc('set_order_status', { p_order: id, p_status: 'confirmado' })).error).not.toBeNull()
  })
})
