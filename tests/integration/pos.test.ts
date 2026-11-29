import { randomUUID } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { beforeEach, describe, expect, it } from 'vitest'
import { adminClient, closeAnyOpenCash, makeProduct, sellerClient, service } from './helpers'

beforeEach(closeAnyOpenCash)

type Line = { variant_id: string; cantidad: number; precio_unitario: number }
const sale = (items: Line[], over: Record<string, unknown> = {}) => ({
  payload: { idempotency_key: randomUUID(), tipo_cliente: 'publico', medio_pago: 'efectivo', items, ...over },
})

/** Producto con stock y costo cargados por una entrada. */
async function stocked(opts: { stock: number; costo: number; precio?: number; peinadora?: number | null; mayorista?: number | null }) {
  const { product, variant } = await makeProduct({ stock: 0, precio: opts.precio ?? 18900 })
  const s = service()
  if (opts.peinadora !== undefined || opts.mayorista !== undefined)
    await s.from('product_special_prices').upsert({ product_id: product.id, precio_peinadora: opts.peinadora ?? null, precio_mayorista: opts.mayorista ?? null })
  const a = await adminClient()
  if (opts.stock > 0)
    await a.rpc('inventory_entry', { payload: { idempotency_key: randomUUID(), items: [{ variant_id: variant.id, cantidad: opts.stock, costo_unitario: opts.costo }] } })
  return { product, variant }
}
const stockOf = async (id: string) => (await service().from('product_variants').select('stock').eq('id', id).single()).data!.stock as number
const sumOf = async (id: string) => ((await service().from('inventory_movements').select('cantidad').eq('variant_id', id)).data ?? []).reduce((a, m) => a + m.cantidad, 0)
const open = async (c: SupabaseClient) => {
  const r = await c.rpc('cash_open', { p_base: 50000 })
  if (r.error) throw r.error
}

describe('pos_create_sale', () => {
  it('needs an open register', async () => {
    const s = await sellerClient()
    const { variant } = await stocked({ stock: 5, costo: 9000 })
    const { data } = await s.rpc('pos_create_sale', sale([{ variant_id: variant.id, cantidad: 1, precio_unitario: 18900 }]))
    expect(data).toEqual({ ok: false, error: 'no_open_cash' })
  })

  it('sells 2 units to the public: total, cost, stock, movement; today hides costs', async () => {
    const s = await sellerClient()
    await open(s)
    const { variant } = await stocked({ stock: 5, costo: 9000 })
    const { data } = await s.rpc('pos_create_sale', sale([{ variant_id: variant.id, cantidad: 2, precio_unitario: 18900 }]))
    expect(data).toMatchObject({ ok: true, total: 37800, numero: expect.stringMatching(/^V\d{4,}$/) })
    expect(JSON.stringify(data)).not.toMatch(/costo/)
    const { data: row } = await service().from('sales').select('total, costo_total, tipo_cliente, medio_pago, sale_items(precio_lista, costo_total)').eq('numero', data.numero).single()
    expect(row).toMatchObject({ total: 37800, costo_total: 18000, tipo_cliente: 'publico', medio_pago: 'efectivo', sale_items: [{ precio_lista: 18900, costo_total: 18000 }] })
    expect(await stockOf(variant.id)).toBe(3)
    const { data: mov } = await service().from('inventory_movements').select('tipo, cantidad, costo_unitario, stock_resultante').eq('variant_id', variant.id).eq('tipo', 'venta_local').single()
    expect(mov).toMatchObject({ cantidad: -2, stock_resultante: 3 })
    expect(Number(mov!.costo_unitario)).toBe(9000)
    const today = await s.rpc('pos_today')
    expect(JSON.stringify(today.data)).not.toMatch(/costo|ganancia/)
    expect(today.data).toEqual(expect.arrayContaining([expect.objectContaining({ numero: data.numero, total: 37800, medio_pago: 'efectivo', vendedora: 'Vendedora Test' })]))
    const sum = await s.rpc('cash_summary')
    expect(sum.data).toMatchObject({ ventas: { efectivo: 37800 }, efectivo_esperado: 87800 })
  })

  it('peinadora gets the special list price', async () => {
    const s = await sellerClient()
    await open(s)
    const { variant } = await stocked({ stock: 5, costo: 9000, peinadora: 15000 })
    const { data } = await s.rpc('pos_create_sale', sale([{ variant_id: variant.id, cantidad: 1, precio_unitario: 15000 }], { tipo_cliente: 'peinadora' }))
    expect(data).toMatchObject({ ok: true, total: 15000, items: [{ precio_lista: 15000 }] })
  })

  it('the seller discount cap is enforced in SQL; the admin has none', async () => {
    const s = await sellerClient()
    await open(s)
    const { variant } = await stocked({ stock: 5, costo: 9000, peinadora: 15000 })
    const line = [{ variant_id: variant.id, cantidad: 1, precio_unitario: 11900 }]
    expect((await s.rpc('pos_create_sale', sale(line, { tipo_cliente: 'peinadora' }))).data).toMatchObject({ ok: false, error: 'discount_cap', variant_id: variant.id })
    expect((await s.rpc('pos_create_sale', sale([{ ...line[0], precio_unitario: 12000 }], { tipo_cliente: 'peinadora' }))).data).toMatchObject({ ok: true })
    const a = await adminClient()
    expect((await a.rpc('pos_create_sale', sale(line, { tipo_cliente: 'peinadora' }))).data).toMatchObject({ ok: true, total: 11900 })
  })

  it('a seller claiming mayorista still cannot go below the mayorista price minus the cap', async () => {
    const s = await sellerClient()
    await open(s)
    const { variant } = await stocked({ stock: 5, costo: 9000, mayorista: 13500 })
    const { data } = await s.rpc('pos_create_sale', sale([{ variant_id: variant.id, cantidad: 1, precio_unitario: 10700 }], { tipo_cliente: 'mayorista' }))
    expect(data).toMatchObject({ ok: false, error: 'discount_cap' })
  })

  it('applies weight rules: 120 g is invalid, 150 g of $80/g is $12.000', async () => {
    const s = await sellerClient()
    await open(s)
    const { product, variant } = await stocked({ stock: 2350, costo: 41.5448, precio: 80 })
    await service().from('products').update({ unidad: 'gramo', minimo: 100, salto: 50 }).eq('id', product.id)
    expect((await s.rpc('pos_create_sale', sale([{ variant_id: variant.id, cantidad: 120, precio_unitario: 80 }]))).data).toMatchObject({ ok: false, error: 'invalid_qty' })
    const { data } = await s.rpc('pos_create_sale', sale([{ variant_id: variant.id, cantidad: 150, precio_unitario: 80 }]))
    expect(data).toMatchObject({ ok: true, total: 12000 })
    const { data: item } = await service().from('sale_items').select('costo_total').eq('variant_id', variant.id).single()
    expect(item!.costo_total).toBe(6232)
  })

  it('refuses more than the stock and negative prices', async () => {
    const s = await sellerClient()
    await open(s)
    const { variant } = await stocked({ stock: 2, costo: 9000 })
    expect((await s.rpc('pos_create_sale', sale([{ variant_id: variant.id, cantidad: 3, precio_unitario: 18900 }]))).data).toEqual({ ok: false, error: 'no_stock', variant_id: variant.id, stock: 2 })
    expect((await s.rpc('pos_create_sale', sale([{ variant_id: variant.id, cantidad: 1, precio_unitario: -1 }]))).data).toMatchObject({ ok: false, error: 'invalid_price' })
    expect(await stockOf(variant.id)).toBe(2)
  })

  it('a failing second line leaves nothing behind (atomic)', async () => {
    const s = await sellerClient()
    await open(s)
    const a1 = await stocked({ stock: 5, costo: 9000 })
    const b1 = await stocked({ stock: 0, costo: 9000 })
    const { data } = await s.rpc('pos_create_sale', sale([
      { variant_id: a1.variant.id, cantidad: 1, precio_unitario: 18900 },
      { variant_id: b1.variant.id, cantidad: 1, precio_unitario: 18900 },
    ]))
    expect(data).toMatchObject({ ok: false, error: 'no_stock' })
    expect(await stockOf(a1.variant.id)).toBe(5)
    expect(await sumOf(a1.variant.id)).toBe(5)
  })

  it('concurrency: the last unit sold twice at once → exactly one wins', async () => {
    const s1 = await sellerClient()
    const s2 = await sellerClient()
    await open(s1)
    const { variant } = await stocked({ stock: 1, costo: 9000 })
    const line = [{ variant_id: variant.id, cantidad: 1, precio_unitario: 18900 }]
    const [r1, r2] = await Promise.all([s1.rpc('pos_create_sale', sale(line)), s2.rpc('pos_create_sale', sale(line))])
    const oks = [r1.data, r2.data].filter((d) => d?.ok)
    const fails = [r1.data, r2.data].filter((d) => d && !d.ok)
    expect(oks).toHaveLength(1)
    expect(fails).toEqual([{ ok: false, error: 'no_stock', variant_id: variant.id, stock: 0 }])
    expect(await stockOf(variant.id)).toBe(0)
  })

  it('is idempotent by key', async () => {
    const s = await sellerClient()
    await open(s)
    const { variant } = await stocked({ stock: 5, costo: 9000 })
    const p = sale([{ variant_id: variant.id, cantidad: 1, precio_unitario: 18900 }])
    const r1 = await s.rpc('pos_create_sale', p)
    const r2 = await s.rpc('pos_create_sale', p)
    expect(r2.data).toEqual(r1.data)
    expect(await stockOf(variant.id)).toBe(4)
  })
})

describe('pos_void_sale', () => {
  it('only the admin voids; stock returns at the original cost', async () => {
    const s = await sellerClient()
    await open(s)
    const { variant } = await stocked({ stock: 5, costo: 9000 })
    const { data } = await s.rpc('pos_create_sale', sale([{ variant_id: variant.id, cantidad: 2, precio_unitario: 18900 }]))
    const { data: row } = await service().from('sales').select('id').eq('numero', data.numero).single()
    expect((await s.rpc('pos_void_sale', { p_sale: row!.id, p_motivo: 'error' })).error).not.toBeNull()

    // llega mercancía a otro costo: la anulación igual devuelve a 9.000
    const a = await adminClient()
    await a.rpc('inventory_entry', { payload: { idempotency_key: randomUUID(), items: [{ variant_id: variant.id, cantidad: 3, costo_unitario: 12000 }] } })
    expect((await a.rpc('pos_void_sale', { p_sale: row!.id, p_motivo: 'se equivocó de color' })).error).toBeNull()
    expect(await stockOf(variant.id)).toBe(8)
    expect(await sumOf(variant.id)).toBe(8)
    const { data: mov } = await service().from('inventory_movements').select('cantidad, costo_unitario').eq('variant_id', variant.id).eq('tipo', 'anulacion_local').single()
    expect([mov!.cantidad, Number(mov!.costo_unitario)]).toEqual([2, 9000])
    const today = (await s.rpc('pos_today')).data as { numero: string }[]
    expect(today.some((t) => t.numero === data.numero)).toBe(false)
    expect((await a.rpc('pos_void_sale', { p_sale: row!.id, p_motivo: 'otra vez' })).error?.message).toMatch(/already_void/)
  })

  it('pos_quick_adjust is admin only', async () => {
    const s = await sellerClient()
    const { variant } = await stocked({ stock: 0, costo: 9000 })
    expect((await s.rpc('pos_quick_adjust', { p_variant: variant.id, p_cantidad: 2, p_motivo: 'estaba en vitrina' })).error).not.toBeNull()
    const a = await adminClient()
    expect((await a.rpc('pos_quick_adjust', { p_variant: variant.id, p_cantidad: 2, p_motivo: 'estaba en vitrina' })).data).toMatchObject({ ok: true, stock: 2 })
  })

  it('sellers cannot read sales tables directly', async () => {
    const s = await sellerClient()
    expect((await s.from('sale_items').select('costo_total')).data ?? []).toEqual([])
    expect((await s.from('sales').select('costo_total')).data ?? []).toEqual([])
  })
})
