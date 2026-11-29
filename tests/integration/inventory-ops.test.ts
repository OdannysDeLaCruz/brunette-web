import { randomUUID } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { adminClient, makeProduct, sellerClient, service } from './helpers'

async function costOf(variantId: string) {
  const { data } = await service().from('variant_costs').select('costo_promedio').eq('variant_id', variantId).maybeSingle()
  return data ? Number(data.costo_promedio) : null
}
async function stockOf(variantId: string) {
  const { data } = await service().from('product_variants').select('stock').eq('id', variantId).single()
  return data!.stock as number
}
async function sumOf(variantId: string) {
  const { data } = await service().from('inventory_movements').select('cantidad').eq('variant_id', variantId)
  return (data ?? []).reduce((a, m) => a + m.cantidad, 0)
}
const entry = (variant_id: string, cantidad: number, costo_unitario: number, key = randomUUID()) => ({
  payload: { proveedor: 'Distribuidora X', idempotency_key: key, items: [{ variant_id, cantidad, costo_unitario }] },
})

describe('inventory_entry', () => {
  it('recalculates the weighted average cost and raises stock', async () => {
    const c = await adminClient()
    const { variant } = await makeProduct({ stock: 0 })
    expect((await c.rpc('inventory_entry', entry(variant.id, 10, 2000))).error).toBeNull()
    expect(await costOf(variant.id)).toBe(2000)
    expect(await stockOf(variant.id)).toBe(10)
    await c.rpc('inventory_entry', entry(variant.id, 10, 2400))
    expect(await costOf(variant.id)).toBe(2200)
    expect(await stockOf(variant.id)).toBe(20)
    const { data } = await service().from('inventory_movements').select('tipo, cantidad, stock_resultante, costo_unitario, ref_tipo').eq('variant_id', variant.id).order('created_at')
    expect(data!.map((m) => [m.tipo, m.cantidad, m.stock_resultante, Number(m.costo_unitario), m.ref_tipo])).toEqual([
      ['entrada', 10, 10, 2000, 'compra'],
      ['entrada', 10, 20, 2400, 'compra'],
    ])
  })

  it('handles per-gram costs with 4 decimals', async () => {
    const c = await adminClient()
    const { variant } = await makeProduct({ stock: 0 })
    await c.rpc('inventory_entry', entry(variant.id, 2350, 40.5))
    await c.rpc('inventory_entry', entry(variant.id, 1000, 44))
    expect(await costOf(variant.id)).toBe(41.5448)
  })

  it('is idempotent by key', async () => {
    const c = await adminClient()
    const { variant } = await makeProduct({ stock: 0 })
    const key = randomUUID()
    const a = await c.rpc('inventory_entry', entry(variant.id, 4, 1000, key))
    const b = await c.rpc('inventory_entry', entry(variant.id, 4, 1000, key))
    expect(a.data).toBe(b.data)
    expect(await stockOf(variant.id)).toBe(4)
  })

  it('rejects zero quantity', async () => {
    const c = await adminClient()
    const { variant } = await makeProduct({ stock: 0 })
    expect((await c.rpc('inventory_entry', entry(variant.id, 0, 1000))).error).not.toBeNull()
  })
})

describe('inventory_adjust and inventory_revalue', () => {
  it('adjusts at the current cost and refuses negative stock', async () => {
    const c = await adminClient()
    const { variant } = await makeProduct({ stock: 0 })
    await c.rpc('inventory_entry', entry(variant.id, 10, 2000))
    await c.rpc('inventory_entry', entry(variant.id, 10, 2400))
    const r = await c.rpc('inventory_adjust', { p_variant: variant.id, p_cantidad: -3, p_motivo: 'daño' })
    expect(r.data).toMatchObject({ ok: true, stock: 17 })
    const { data: last } = await service().from('inventory_movements').select('tipo, cantidad, costo_unitario, motivo').eq('variant_id', variant.id).order('created_at', { ascending: false }).limit(1).single()
    expect([last!.tipo, last!.cantidad, Number(last!.costo_unitario), last!.motivo]).toEqual(['ajuste', -3, 2200, 'daño'])

    const neg = await c.rpc('inventory_adjust', { p_variant: variant.id, p_cantidad: -50, p_motivo: 'conteo' })
    expect(neg.data).toEqual({ ok: false, error: 'negative_stock', stock: 17 })
    expect(await stockOf(variant.id)).toBe(17)
    expect(await costOf(variant.id)).toBe(2200)
    expect(await sumOf(variant.id)).toBe(17)
  })

  it('requires a reason and a non-zero quantity', async () => {
    const c = await adminClient()
    const { variant } = await makeProduct({ stock: 5 })
    expect((await c.rpc('inventory_adjust', { p_variant: variant.id, p_cantidad: -1, p_motivo: '  ' })).error).not.toBeNull()
    expect((await c.rpc('inventory_adjust', { p_variant: variant.id, p_cantidad: 0, p_motivo: 'x' })).error).not.toBeNull()
  })

  it('revalues the cost with a zero-quantity movement', async () => {
    const c = await adminClient()
    const { variant } = await makeProduct({ stock: 5 })
    expect((await c.rpc('inventory_revalue', { p_variant: variant.id, p_costo: 3100, p_motivo: 'costo real' })).error).toBeNull()
    expect(await costOf(variant.id)).toBe(3100)
    const { data } = await service().from('inventory_movements').select('tipo, cantidad, costo_unitario').eq('variant_id', variant.id).eq('cantidad', 0)
    expect(data!.map((m) => [m.tipo, Number(m.costo_unitario)])).toEqual([['ajuste', 3100]])
    expect(await sumOf(variant.id)).toBe(5)
  })

  it('a seller cannot run any of the three functions', async () => {
    const s = await sellerClient()
    const { variant } = await makeProduct({ stock: 5 })
    expect((await s.rpc('inventory_entry', entry(variant.id, 1, 1000))).error).not.toBeNull()
    expect((await s.rpc('inventory_adjust', { p_variant: variant.id, p_cantidad: 1, p_motivo: 'x' })).error).not.toBeNull()
    expect((await s.rpc('inventory_revalue', { p_variant: variant.id, p_costo: 1, p_motivo: 'x' })).error).not.toBeNull()
    expect(await stockOf(variant.id)).toBe(5)
    expect(await costOf(variant.id)).toBeNull()
  })
})
