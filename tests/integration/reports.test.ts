import { randomUUID } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { beforeEach, describe, expect, it } from 'vitest'
import { adminClient, closeAnyOpenCash, makeProduct, orderPayload, sellerClient, service } from './helpers'

beforeEach(closeAnyOpenCash)

/** Cada prueba usa días propios (lejos de hoy) para no mezclarse con ventas de otras pruebas. */
const summary = async (c: SupabaseClient, desde: string, hasta = desde, canal = 'todo', tipo = 'todos') =>
  (await c.rpc('report_summary', { p_desde: desde, p_hasta: hasta, p_canal: canal, p_tipo: tipo })).data

async function product(costo: number | null, precio = 18900) {
  const { product, variant } = await makeProduct({ stock: costo === null ? 20 : 0, precio })
  if (costo !== null) {
    const a = await adminClient()
    await a.rpc('inventory_entry', { payload: { idempotency_key: randomUUID(), items: [{ variant_id: variant.id, cantidad: 20, costo_unitario: costo }] } })
  }
  return { product, variant }
}

async function localSale(at: string, variantId: string, cantidad: number, precio: number, tipo = 'publico') {
  const s = await sellerClient()
  await s.rpc('cash_open', { p_base: 0 })
  const { data } = await s.rpc('pos_create_sale', {
    payload: { idempotency_key: randomUUID(), tipo_cliente: tipo, medio_pago: 'efectivo', items: [{ variant_id: variantId, cantidad, precio_unitario: precio }] },
  })
  if (!data?.ok) throw new Error(JSON.stringify(data))
  await service().from('sales').update({ created_at: at }).eq('id', data.id)
  await closeAnyOpenCash()
  return data.id as string
}

async function onlineSale(at: string, productId: string, variantId: string, cantidad: number, precio: number) {
  const p = orderPayload([{ product_id: productId, variant_id: variantId, cantidad }])
  p.items[0].precio_unitario = precio
  p.subtotal = precio * cantidad
  const { data } = await service().rpc('create_order', { payload: p })
  const { data: o } = await service().from('orders').select('id').eq('codigo', data[0].codigo).single()
  const a = await adminClient()
  await a.rpc('set_order_status', { p_order: o!.id, p_status: 'confirmado' })
  await a.rpc('set_order_status', { p_order: o!.id, p_status: 'entregado', p_medio_pago: 'nequi' })
  await service().from('orders').update({ entregado_at: at }).eq('id', o!.id)
}

describe('report_summary', () => {
  it('local + online: sales, base (cost) and profit', async () => {
    const a = await adminClient()
    const jumbo = await product(9000)
    const gel = await product(7000, 15900)
    await localSale('2026-02-10T15:00:00Z', jumbo.variant.id, 2, 18900)
    await onlineSale('2026-02-10T18:00:00Z', gel.product.id, gel.variant.id, 1, 15900)
    expect(await summary(a, '2026-02-10')).toMatchObject({
      ventas: 53700,
      base: 25000,
      ganancia: 28700,
      n_ventas: 2,
      ticket_promedio: 26850,
      por_medio: { efectivo: 37800, nequi: 15900, daviplata: 0 },
      lineas_sin_costo: 0,
    })
    expect(await summary(a, '2026-02-10', '2026-02-10', 'local')).toMatchObject({ ventas: 37800, n_ventas: 1 })
    expect(await summary(a, '2026-02-10', '2026-02-10', 'online')).toMatchObject({ ventas: 15900, n_ventas: 1 })
  })

  it('voided sales are excluded', async () => {
    const a = await adminClient()
    const jumbo = await product(9000)
    const id = await localSale('2026-02-11T15:00:00Z', jumbo.variant.id, 1, 18900)
    await a.rpc('pos_void_sale', { p_sale: id, p_motivo: 'error' })
    expect(await summary(a, '2026-02-11')).toMatchObject({ ventas: 0, n_ventas: 0, anuladas: 1 })
  })

  it('a sale at 23:30 Bogotá (04:30 UTC next day) counts on the Bogotá day', async () => {
    const a = await adminClient()
    const jumbo = await product(9000)
    await localSale('2026-02-13T04:30:00Z', jumbo.variant.id, 1, 18900)
    expect(await summary(a, '2026-02-12')).toMatchObject({ ventas: 18900 })
    expect(await summary(a, '2026-02-13')).toMatchObject({ ventas: 0 })
    const { data: daily } = await a.rpc('report_daily', { p_desde: '2026-02-12', p_hasta: '2026-02-13', p_canal: 'todo', p_tipo: 'todos' })
    expect(daily).toEqual([{ fecha: '2026-02-12', ventas: 18900, base: 9000, ganancia: 9900, n_ventas: 1 }])
  })

  it('filters by customer type; discounts are measured against the type list price', async () => {
    const a = await adminClient()
    const jumbo = await product(9000)
    await service().from('product_special_prices').upsert({ product_id: jumbo.product.id, precio_peinadora: 15000 })
    await localSale('2026-02-14T15:00:00Z', jumbo.variant.id, 1, 18900)
    await localSale('2026-02-14T16:00:00Z', jumbo.variant.id, 1, 14000, 'peinadora')
    expect(await summary(a, '2026-02-14', '2026-02-14', 'todo', 'peinadora')).toMatchObject({ ventas: 14000, n_ventas: 1, descuentos: 1000 })
    expect(await summary(a, '2026-02-14', '2026-02-14', 'todo', 'publico')).toMatchObject({ ventas: 18900, descuentos: 0 })
  })

  it('losses (damage at cost) and cash expenses lower the net profit; withdrawals do not', async () => {
    const a = await adminClient()
    const s = await sellerClient()
    const jumbo = await product(2200)
    await localSale('2026-02-15T15:00:00Z', jumbo.variant.id, 1, 18900)
    await a.rpc('inventory_adjust', { p_variant: jumbo.variant.id, p_cantidad: -2, p_motivo: 'daño' })
    await a.rpc('inventory_adjust', { p_variant: jumbo.variant.id, p_cantidad: -1, p_motivo: 'ajuste por CSV' })
    await service().from('inventory_movements').update({ created_at: '2026-02-15T20:00:00Z' }).eq('variant_id', jumbo.variant.id).eq('tipo', 'ajuste')
    await s.rpc('cash_open', { p_base: 0 })
    await s.rpc('cash_withdraw', { p_tipo: 'gasto', p_monto: 10000, p_motivo: 'domicilio' })
    await s.rpc('cash_withdraw', { p_tipo: 'retiro', p_monto: 5000, p_motivo: 'consignar' })
    const { data: open } = await s.rpc('cash_summary')
    await service().from('cash_movements').update({ created_at: '2026-02-15T21:00:00Z' }).eq('cash_session_id', open.id)
    const r = await summary(a, '2026-02-15')
    expect(r).toMatchObject({ ventas: 18900, base: 2200, ganancia: 16700, perdidas: 4400, gastos: 10000, ganancia_neta: 16700 - 4400 - 10000 })
  })

  it('counts lines without cost', async () => {
    const a = await adminClient()
    const sinCosto = await product(null)
    await localSale('2026-02-16T15:00:00Z', sinCosto.variant.id, 1, 18900)
    expect(await summary(a, '2026-02-16')).toMatchObject({ ventas: 18900, base: 0, lineas_sin_costo: 1 })
  })

  it('top products by quantity, income and profit', async () => {
    const a = await adminClient()
    const x = await product(9000)
    const y = await product(1000, 5000)
    await localSale('2026-02-17T15:00:00Z', x.variant.id, 1, 18900)
    await localSale('2026-02-17T16:00:00Z', y.variant.id, 3, 5000)
    const top = async (p_por: string) =>
      ((await a.rpc('report_top', { p_desde: '2026-02-17', p_hasta: '2026-02-17', p_canal: 'todo', p_tipo: 'todos', p_por, p_limit: 5 })).data as { variant_id: string }[]).map((r) => r.variant_id)
    expect(await top('cantidad')).toEqual([y.variant.id, x.variant.id])
    expect(await top('ingreso')).toEqual([x.variant.id, y.variant.id])
    expect(await top('ganancia')).toEqual([y.variant.id, x.variant.id])
  })

  it('sellers cannot run reports', async () => {
    const s = await sellerClient()
    expect((await s.rpc('report_summary', { p_desde: '2026-02-10', p_hasta: '2026-02-10', p_canal: 'todo', p_tipo: 'todos' })).error).not.toBeNull()
    expect((await s.from('sales_lines_v').select('*')).data ?? []).toEqual([])
  })
})
