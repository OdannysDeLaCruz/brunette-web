import { describe, expect, it } from 'vitest'
import { applyImport, loadCatalog } from '@/lib/csv/apply'
import { exportCsv } from '@/lib/csv/export'
import { parseCsv } from '@/lib/csv/parse'
import { planImport } from '@/lib/csv/plan-import'
import { adminClient, service } from './helpers'

const H = 'producto_id,variante_id,producto,categoria,descripcion,peso_g,precio,descuento_pct,color_nombre,color_codigo,color_hex,familia_color,precio_color,stock,dias_entrega,activo,nuevo,destacado,imagenes,unidad,minimo,salto'

describe('applyImport', () => {
  it('creates categories, products and variants, then a re-export round-trips with no changes', async () => {
    const c = await adminClient()
    const text = [
      H,
      ',,Peluca Lace Frontal,Pelucas Import,Pelo natural,300,180000,,Negro,1B,#111111,Negro,,2,,si,si,no,',
      ',,Peluca Lace Frontal,Pelucas Import,Pelo natural,300,180000,,Miel,27,#c27f3d,Rubio,190000,0,10,si,si,no,',
      ',,Spray Brillo Import,Cuidado,,150,14900,,,,,,,9,,si,no,no,',
    ].join('\n')
    const { rows, errors } = parseCsv(text)
    expect(errors).toEqual([])
    const plan = planImport(rows, await loadCatalog(c))
    expect(plan.errors).toEqual([])
    const result = await applyImport(c, plan)
    expect(result).toMatchObject({ products: 2, variants: 3, updates: 0, categories: 1 })

    const { data: p } = await c.from('products').select('slug, precio, categories(nombre), product_variants(codigo_color, stock, dias_entrega, precio, oculta)').eq('nombre', 'Peluca Lace Frontal').single()
    expect(p!.slug).toBe('peluca-lace-frontal')
    expect((p!.categories as unknown as { nombre: string }).nombre).toBe('Pelucas Import')
    expect(p!.product_variants).toHaveLength(2)

    const again = planImport(parseCsv(exportCsv(await loadCatalog(c))).rows, await loadCatalog(c))
    expect(again).toMatchObject({ productCreates: [], productUpdates: [], variantCreates: [], variantUpdates: [], errors: [] })
  })

  it('applies stock updates by variant id', async () => {
    const c = await adminClient()
    const cat = await loadCatalog(c)
    const jumbo = cat.products.find((p) => p.nombre === 'Cabello Jumbo Premium')!
    const v = cat.variants.find((x) => x.product_id === jumbo.id && x.codigo_color === '1B')!
    const text = exportCsv({ ...cat, products: [jumbo], variants: [{ ...v, stock: 99 }] })
    const plan = planImport(parseCsv(text).rows, cat)
    expect(plan.variantUpdates).toEqual([{ id: v.id, changes: { stock: 99 } }])
    await applyImport(c, plan)
    const { data } = await c.from('product_variants').select('stock').eq('id', v.id).single()
    expect(data!.stock).toBe(99)
  })
})

describe('applyImport with costs', () => {
  const H2 = `${H},costo,precio_peinadora,precio_mayorista`
  const movements = async (variantId: string) =>
    (await service().from('inventory_movements').select('tipo, cantidad, costo_unitario, motivo').eq('variant_id', variantId).order('created_at')).data!.map((m) => ({
      ...m,
      costo_unitario: m.costo_unitario === null ? null : Number(m.costo_unitario),
    }))
  const stockAndSum = async (variantId: string) => {
    const { data: v } = await service().from('product_variants').select('stock').eq('id', variantId).single()
    const sum = (await movements(variantId)).reduce((a, m) => a + m.cantidad, 0)
    return [v!.stock, sum]
  }

  it('a new variant with cost and stock gets its cost and an initial movement', async () => {
    const c = await adminClient()
    const text = [H2, ',,Trenza Costeada,Trenzas,,120,21000,,Negro,1B,#111111,Negro,,10,,si,no,no,,unidad,1,1,2000,17000,'].join('\n')
    const plan = planImport(parseCsv(text).rows, await loadCatalog(c))
    expect(plan.errors).toEqual([])
    await applyImport(c, plan)
    const cat = await loadCatalog(c)
    const p = cat.products.find((x) => x.nombre === 'Trenza Costeada')!
    expect(p).toMatchObject({ precio_peinadora: 17000, precio_mayorista: null })
    const v = cat.variants.find((x) => x.product_id === p.id)!
    expect(v.costo).toBe(2000)
    expect(await movements(v.id)).toEqual([{ tipo: 'inicial', cantidad: 10, costo_unitario: 2000, motivo: 'stock inicial por CSV' }])
  })

  it('a stock change becomes an adjustment and a cost change a revaluation', async () => {
    const c = await adminClient()
    const text = [H2, ',,Trenza Ajustada,Trenzas,,120,21000,,Negro,1B,#111111,Negro,,40,,si,no,no,,unidad,1,1,2000,,'].join('\n')
    await applyImport(c, planImport(parseCsv(text).rows, await loadCatalog(c)))
    let cat = await loadCatalog(c)
    const p = cat.products.find((x) => x.nombre === 'Trenza Ajustada')!
    const v = cat.variants.find((x) => x.product_id === p.id)!
    const exported = exportCsv({ ...cat, products: [p], variants: [{ ...v, stock: 35, costo: 2100 }] })
    const plan = planImport(parseCsv(exported).rows, cat)
    expect(plan.costChanges).toEqual([{ variantId: v.id, from: 2000, to: 2100 }])
    await applyImport(c, plan)
    expect((await movements(v.id)).slice(1)).toEqual([
      { tipo: 'ajuste', cantidad: -5, costo_unitario: 2000, motivo: 'ajuste por CSV' },
      { tipo: 'ajuste', cantidad: 0, costo_unitario: 2100, motivo: 'revalorización por CSV' },
    ])
    const [stock, sum] = await stockAndSum(v.id)
    expect(stock).toBe(35)
    expect(sum).toBe(35)
    cat = await loadCatalog(c)
    expect(cat.variants.find((x) => x.id === v.id)!.costo).toBe(2100)
  })

  it('special prices round-trip: export then import has no changes', async () => {
    const c = await adminClient()
    const cat = await loadCatalog(c)
    const again = planImport(parseCsv(exportCsv(cat)).rows, cat)
    expect(again).toMatchObject({ productUpdates: [], variantUpdates: [], costChanges: [], errors: [] })
    // por slug: otra prueba crea un producto con el mismo nombre
    const { data: seeded } = await c.from('products').select('id').eq('slug', 'cabello-jumbo-premium').single()
    expect(cat.products.find((p) => p.id === seeded!.id)).toMatchObject({ precio_peinadora: 15000, precio_mayorista: 13500 })
  })
})

