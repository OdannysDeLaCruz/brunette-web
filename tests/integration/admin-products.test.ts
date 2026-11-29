import { describe, expect, it } from 'vitest'
import { quickUpdateVariantCore, saveCategoryCore, saveProductCore, type ProductFormData } from '@/lib/admin/products'
import { adminClient, anon } from './helpers'

const base = (over: Partial<ProductFormData> = {}): ProductFormData => ({
  nombre: 'Gel Fijador Extra',
  category_id: null,
  descripcion: 'Fijación fuerte',
  peso_g: 100,
  precio: 15900,
  descuento_pct: null,
  descuento_desde: null,
  descuento_hasta: null,
  nuevo: false,
  destacado: false,
  activo: true,
  hasColors: false,
  stock: 7,
  dias_entrega: null,
  variants: [],
  ...over,
})

describe('saveProductCore', () => {
  it('a product without colors gets one hidden variant with its stock', async () => {
    const c = await adminClient()
    const r = await saveProductCore(c, base())
    expect(r.ok).toBe(true)
    if (!r.ok) return
    const { data } = await c.from('product_variants').select('oculta, stock, activa').eq('product_id', r.id)
    expect(data).toEqual([{ oculta: true, stock: 7, activa: true }])
  })

  it('creates colored variants and generates a unique slug', async () => {
    const c = await adminClient()
    const data = base({
      nombre: 'Cabello Jumbo Premium',
      hasColors: true,
      variants: [
        { nombre_color: 'Negro', codigo_color: '1B', muestra_hex: '#111111', familia_color: 'Negro', precio: null, stock: 3, dias_entrega: null, activa: true },
        { nombre_color: 'Miel', codigo_color: '27', muestra_hex: '#c27f3d', familia_color: 'Rubio', precio: 22000, stock: 0, dias_entrega: 5, activa: true },
      ],
    })
    const r = await saveProductCore(c, data)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    const { data: p } = await c.from('products').select('slug').eq('id', r.id).single()
    expect(p!.slug).toMatch(/^cabello-jumbo-premium-\d+$/) // ya existe en el seed
    const { data: vs } = await c.from('product_variants').select('codigo_color, oculta').eq('product_id', r.id).order('orden')
    expect(vs).toEqual([
      { codigo_color: '1B', oculta: false },
      { codigo_color: '27', oculta: false },
    ])
  })

  it('renaming keeps the slug; removed variants are deactivated, not deleted', async () => {
    const c = await adminClient()
    const created = await saveProductCore(
      c,
      base({
        nombre: 'Labial Test',
        hasColors: true,
        variants: [
          { nombre_color: 'Rojo', codigo_color: null, muestra_hex: '#f00', familia_color: null, precio: null, stock: 1, dias_entrega: null, activa: true },
          { nombre_color: 'Rosa', codigo_color: null, muestra_hex: '#f0f', familia_color: null, precio: null, stock: 1, dias_entrega: null, activa: true },
        ],
      }),
    )
    if (!created.ok) throw new Error('create failed')
    const { data: before } = await c.from('products').select('slug').eq('id', created.id).single()
    const { data: vs } = await c.from('product_variants').select('id, nombre_color').eq('product_id', created.id).order('orden')
    const r = await saveProductCore(
      c,
      base({
        id: created.id,
        nombre: 'Labial Renombrado',
        hasColors: true,
        variants: [{ id: vs![0].id, nombre_color: 'Rojo', codigo_color: null, muestra_hex: '#f00', familia_color: null, precio: null, stock: 4, dias_entrega: null, activa: true }],
      }),
    )
    expect(r.ok).toBe(true)
    const { data: after } = await c.from('products').select('slug, nombre').eq('id', created.id).single()
    expect(after).toEqual({ slug: before!.slug, nombre: 'Labial Renombrado' })
    const { data: vs2 } = await c.from('product_variants').select('nombre_color, activa, stock').eq('product_id', created.id).order('orden')
    expect(vs2).toEqual([
      { nombre_color: 'Rojo', activa: true, stock: 4 },
      { nombre_color: 'Rosa', activa: false, stock: 1 },
    ])
  })

  it('validates required fields', async () => {
    const c = await adminClient()
    const r = await saveProductCore(c, base({ nombre: '', precio: -5 }))
    expect(r.ok).toBe(false)
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(['nombre', 'precio'])
  })

  it('a colored product needs at least one color', async () => {
    const c = await adminClient()
    const r = await saveProductCore(c, base({ hasColors: true, variants: [] }))
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.errors).toHaveProperty('variants')
  })

  it('fails for non-admin clients (RLS)', async () => {
    const r = await saveProductCore(anon(), base({ nombre: 'Hack' }))
    expect(r.ok).toBe(false)
  })
})

describe('saveProductCore by weight', () => {
  it('stores unit, minimum and step, with price per gram', async () => {
    const c = await adminClient()
    const r = await saveProductCore(c, base({ nombre: 'Pelo Pesado Admin', precio: 80, unidad: 'gramo', minimo: 100, salto: 50, stock: 2350 }))
    expect(r.ok).toBe(true)
    if (!r.ok) return
    const { data } = await c.from('products').select('precio, unidad, minimo, salto, product_variants(stock)').eq('id', r.id).single()
    expect(data).toMatchObject({ precio: 80, unidad: 'gramo', minimo: 100, salto: 50, product_variants: [{ stock: 2350 }] })
  })

  it('rejects a step or minimum of zero', async () => {
    const c = await adminClient()
    const r = await saveProductCore(c, base({ nombre: 'Malo', unidad: 'gramo', minimo: 0, salto: 50 }))
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.errors).toHaveProperty('minimo')
  })
})

describe('saveProductCore stock safety', () => {
  async function setup() {
    const c = await adminClient()
    const created = await saveProductCore(c, base({ nombre: 'Stock Seguro', stock: 10 }))
    if (!created.ok) throw new Error()
    const { data: v } = await c.from('product_variants').select('id').eq('product_id', created.id).single()
    // mientras el formulario está abierto, se confirma un pedido: 10 → 8
    await c.from('product_variants').update({ stock: 8 }).eq('id', v!.id)
    return { c, id: created.id, variantId: v!.id }
  }

  it('saving other fields does not overwrite a stock that changed meanwhile', async () => {
    const { c, id, variantId } = await setup()
    const r = await saveProductCore(c, base({ id, nombre: 'Stock Seguro', precio: 20000, stock: 10, stock_original: 10 }))
    expect(r.ok).toBe(true)
    const { data } = await c.from('product_variants').select('stock').eq('id', variantId).single()
    expect(data!.stock).toBe(8)
  })

  it('editing a stock that changed meanwhile reports a conflict', async () => {
    const { c, id, variantId } = await setup()
    const r = await saveProductCore(c, base({ id, nombre: 'Stock Seguro', stock: 15, stock_original: 10 }))
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.errors.stock).toMatch(/cambió mientras editabas/)
    const { data } = await c.from('product_variants').select('stock').eq('id', variantId).single()
    expect(data!.stock).toBe(8)
  })
})

describe('quickUpdateVariantCore', () => {
  it('rejects negative stock and updates valid values', async () => {
    const c = await adminClient()
    const created = await saveProductCore(c, base({ nombre: 'Quick Test' }))
    if (!created.ok) throw new Error()
    const { data: v } = await c.from('product_variants').select('id').eq('product_id', created.id).single()
    expect((await quickUpdateVariantCore(c, v!.id, { stock: -1 })).ok).toBe(false)
    expect((await quickUpdateVariantCore(c, v!.id, { stock: 12, precio: 17000 })).ok).toBe(true)
    const { data } = await c.from('product_variants').select('stock, precio').eq('id', v!.id).single()
    expect(data).toEqual({ stock: 12, precio: 17000 })
  })
})

describe('saveCategoryCore', () => {
  it('creates a category with a slug', async () => {
    const c = await adminClient()
    const r = await saveCategoryCore(c, { nombre: 'Pelucas Lace', imagen_url: null, activa: true })
    expect(r.ok).toBe(true)
    const { data } = await c.from('categories').select('slug').eq('nombre', 'Pelucas Lace').single()
    expect(data!.slug).toBe('pelucas-lace')
  })
})

describe('saveProductCore special prices', () => {
  it('stores peinadora and mayorista prices; null means public price', async () => {
    const c = await adminClient()
    const r = await saveProductCore(c, base({ nombre: 'Precio Especial', precio_peinadora: 13000, precio_mayorista: null }))
    if (!r.ok) throw new Error(JSON.stringify(r.errors))
    const { data } = await c.from('product_special_prices').select('precio_peinadora, precio_mayorista').eq('product_id', r.id).single()
    expect(data).toEqual({ precio_peinadora: 13000, precio_mayorista: null })
  })
})
