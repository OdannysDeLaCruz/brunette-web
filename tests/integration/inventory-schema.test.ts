import { describe, expect, it } from 'vitest'
import { adminClient, anon, makeProduct, sellerClient, service } from './helpers'

async function sumsMatch() {
  const s = service()
  const { data: vars } = await s.from('product_variants').select('id, stock').limit(10000)
  const { data: movs } = await s.from('inventory_movements').select('variant_id, cantidad').limit(100000)
  const sum = new Map<string, number>()
  for (const m of movs ?? []) sum.set(m.variant_id, (sum.get(m.variant_id) ?? 0) + m.cantidad)
  return (vars ?? []).filter((v) => (sum.get(v.id) ?? 0) !== v.stock)
}

describe('inventory schema', () => {
  it('every variant stock equals the sum of its movements', async () => {
    expect(await sumsMatch()).toEqual([])
  })

  it('direct stock edits outside inventory functions still leave a movement', async () => {
    const { variant } = await makeProduct({ stock: 5 })
    const c = await adminClient()
    await c.from('product_variants').update({ stock: 3 }).eq('id', variant.id)
    const { data } = await service().from('inventory_movements').select('tipo, cantidad, stock_resultante').eq('variant_id', variant.id).order('created_at')
    expect(data).toEqual([
      { tipo: 'inicial', cantidad: 5, stock_resultante: 5 },
      { tipo: 'ajuste', cantidad: -2, stock_resultante: 3 },
    ])
    expect(await sumsMatch()).toEqual([])
  })

  it('anon and sellers cannot read costs or movements', async () => {
    const seller = await sellerClient()
    for (const c of [anon(), seller]) {
      expect((await c.from('variant_costs').select('*')).data ?? []).toEqual([])
      expect((await c.from('inventory_movements').select('*')).data ?? []).toEqual([])
      expect((await c.from('purchases').select('*')).data ?? []).toEqual([])
    }
  })

  it('admin reads seed costs', async () => {
    const c = await adminClient()
    const { data } = await c.from('variant_costs').select('variant_id, costo_promedio')
    expect((data ?? []).length).toBeGreaterThan(0)
    expect((data ?? []).every((r) => Number(r.costo_promedio) > 0)).toBe(true)
  })

  it('seller discount cap defaults to 20', async () => {
    const { data } = await anon().from('store_settings').select('tope_descuento_vendedor').single()
    expect(data?.tope_descuento_vendedor).toBe(20)
  })

  it('special prices are private: the public cannot read them, staff can', async () => {
    const { data: prod } = await service().from('products').select('id').eq('slug', 'cabello-jumbo-premium').single()
    // ni como columna del producto…
    const { data: row } = await anon().from('products').select('*').eq('id', prod!.id).single()
    expect(Object.keys(row!)).not.toContain('precio_peinadora')
    expect(Object.keys(row!)).not.toContain('precio_mayorista')
    // …ni en su tabla
    expect((await anon().from('product_special_prices').select('*')).data ?? []).toEqual([])
    const seller = await sellerClient()
    const { data: sp } = await seller.from('product_special_prices').select('precio_peinadora, precio_mayorista').eq('product_id', prod!.id).single()
    expect(sp).toEqual({ precio_peinadora: 15000, precio_mayorista: 13500 })
    // la búsqueda pública tampoco los devuelve
    const { data: found } = await anon().rpc('search_products', { q: 'jumbo' })
    expect(JSON.stringify(found)).not.toMatch(/precio_peinadora|precio_mayorista|13500/)
  })

  it('a seller cannot change special prices', async () => {
    const { data: prod } = await service().from('products').select('id').eq('slug', 'cabello-jumbo-premium').single()
    const seller = await sellerClient()
    await seller.from('product_special_prices').update({ precio_peinadora: 1 }).eq('product_id', prod!.id)
    const { data } = await service().from('product_special_prices').select('precio_peinadora').eq('product_id', prod!.id).single()
    expect(data!.precio_peinadora).toBe(15000)
  })
})
