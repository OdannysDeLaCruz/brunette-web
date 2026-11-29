import { randomUUID } from 'node:crypto'
import { beforeEach, describe, expect, it } from 'vitest'
import { fetchExportLines, fetchReport } from '@/lib/admin/reports'
import { adminClient, closeAnyOpenCash, makeProduct, orderPayload, sellerClient, service } from './helpers'

beforeEach(closeAnyOpenCash)

describe('review fixes', () => {
  it('a POS sale and an online delivery of the same variant at the same time never deadlock', async () => {
    const a = await adminClient()
    const s = await sellerClient()
    await s.rpc('cash_open', { p_base: 0 })
    for (let round = 0; round < 6; round++) {
      const { product, variant } = await makeProduct({ stock: 0, dias_entrega: 5 })
      await a.rpc('inventory_entry', { payload: { idempotency_key: randomUUID(), items: [{ variant_id: variant.id, cantidad: 10, costo_unitario: 1000 }] } })
      const { data } = await service().rpc('create_order', { payload: orderPayload([{ product_id: product.id, variant_id: variant.id, cantidad: 2, bajo_pedido: true }]) })
      const { data: o } = await service().from('orders').select('id').eq('codigo', data[0].codigo).single()
      await a.rpc('set_order_status', { p_order: o!.id, p_status: 'confirmado' })
      const [sale, delivery] = await Promise.all([
        s.rpc('pos_create_sale', { payload: { idempotency_key: randomUUID(), tipo_cliente: 'publico', medio_pago: 'efectivo', items: [{ variant_id: variant.id, cantidad: 1, precio_unitario: 18900 }] } }),
        a.rpc('set_order_status', { p_order: o!.id, p_status: 'entregado', p_medio_pago: 'efectivo' }),
      ])
      expect(sale.error).toBeNull()
      expect(delivery.error).toBeNull()
      expect(sale.data.ok).toBe(true)
      expect(delivery.data.ok).toBe(true)
    }
  })

  it('orders delivered before this version show in reports with an unknown payment method', async () => {
    const a = await adminClient()
    const { product, variant } = await makeProduct({ stock: 5 })
    const { data } = await service().rpc('create_order', { payload: orderPayload([{ product_id: product.id, variant_id: variant.id, cantidad: 1 }]) })
    // como quedaban antes: entregado sin entregado_at ni medio de pago
    await service().from('orders').update({ estado: 'entregado' }).eq('codigo', data[0].codigo)
    const { data: o } = await service().from('orders').select('updated_at').eq('codigo', data[0].codigo).single()
    const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date(o!.updated_at))
    const { summary } = await fetchReport(a, { desde: day, hasta: day, canal: 'online', tipo: 'todos' })
    expect(summary.por_medio.desconocido).toBeGreaterThanOrEqual(18900)
  })

  it('the detail export is not cut at 1000 lines', async () => {
    const a = await adminClient()
    const s = await sellerClient()
    const { product, variant } = await makeProduct({ stock: 5 })
    const cash = (await s.rpc('cash_open', { p_base: 0 })).data as string
    const { data: sale } = await service()
      .from('sales')
      .insert({ idempotency_key: randomUUID(), cash_session_id: cash, user_id: s.userId, tipo_cliente: 'publico', medio_pago: 'efectivo', total: 1001, created_at: '2026-03-20T15:00:00Z' })
      .select('id')
      .single()
    const items = Array.from({ length: 1001 }, () => ({
      sale_id: sale!.id, variant_id: variant.id, product_id: product.id, nombre_snapshot: 'X', unidad: 'unidad', cantidad: 1, precio_lista: 1, precio_unitario: 1, total: 1,
    }))
    const { error } = await service().from('sale_items').insert(items)
    expect(error).toBeNull()
    const lines = await fetchExportLines(a, { desde: '2026-03-20', hasta: '2026-03-20', canal: 'todo', tipo: 'todos' })
    expect(lines).toHaveLength(1001)
  })
})
