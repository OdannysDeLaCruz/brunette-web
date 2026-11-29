import { describe, expect, it } from 'vitest'
import { applyImport, loadCatalog } from '@/lib/csv/apply'
import { exportCsv } from '@/lib/csv/export'
import { parseCsv } from '@/lib/csv/parse'
import { planImport } from '@/lib/csv/plan-import'
import { adminClient } from './helpers'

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
