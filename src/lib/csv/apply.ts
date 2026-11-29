import type { SupabaseClient } from '@supabase/supabase-js'
import { slugify, uniqueSlug } from '@/lib/admin/slug'
import type { ExistingCatalog, ImportPlan } from './plan-import'

type Client = SupabaseClient

export async function loadCatalog(c: Client): Promise<ExistingCatalog> {
  const [cats, prods, vars, imgs] = await Promise.all([
    c.from('categories').select('id, nombre'),
    c.from('products').select('id, nombre, descripcion, peso_g, precio, descuento_pct, activo, nuevo, destacado, unidad, minimo, salto, categories(nombre)').order('nombre').limit(10000),
    c.from('product_variants').select('id, product_id, nombre_color, codigo_color, muestra_hex, familia_color, precio, stock, dias_entrega, oculta, orden').eq('activa', true).order('orden').limit(50000),
    c.from('product_images').select('product_id, variant_id, url').order('orden').limit(50000),
  ])
  return {
    categories: cats.data ?? [],
    products: (prods.data ?? []).map(({ categories, ...p }) => ({ ...p, unidad: p.unidad as 'unidad' | 'gramo', categoryName: (categories as unknown as { nombre: string } | null)?.nombre ?? null })),
    variants: (vars.data ?? []).map(({ orden: _o, ...v }) => v),
    images: imgs.data ?? [],
  }
}

/** Descarga una foto por URL y la guarda en Storage; devuelve la URL pública o null si falla. */
async function copyImage(c: Client, url: string, folder: string): Promise<string | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(15000) })
    const type = res.headers.get('content-type') ?? ''
    if (!res.ok || !type.startsWith('image/')) return null
    const buf = await res.arrayBuffer()
    if (buf.byteLength > 15 * 1024 * 1024) return null
    const ext = type.split('/')[1]?.split(';')[0] || 'jpg'
    const path = `${folder}/${crypto.randomUUID()}.${ext}`
    const { error } = await c.storage.from('catalogo').upload(path, buf, { contentType: type })
    if (error) return null
    return c.storage.from('catalogo').getPublicUrl(path).data.publicUrl
  } catch {
    return null
  }
}

export type ApplyResult = { categories: number; products: number; variants: number; updates: number; images: number; warnings: string[] }

export async function applyImport(c: Client, plan: ImportPlan): Promise<ApplyResult> {
  if (plan.errors.length) throw new Error('El plan tiene errores')
  const warnings: string[] = []

  // categorías
  const { data: cats } = await c.from('categories').select('id, nombre, orden')
  const catId = new Map((cats ?? []).map((x) => [x.nombre.trim().toLowerCase(), x.id as string]))
  let orden = (cats ?? []).length
  for (const nombre of plan.newCategories) {
    const slug = await uniqueSlug(slugify(nombre), async (s) => ((await c.from('categories').select('id', { count: 'exact', head: true }).eq('slug', s)).count ?? 0) > 0)
    const { data } = await c.from('categories').insert({ nombre, slug, orden: ++orden }).select('id').single()
    if (data) catId.set(nombre.trim().toLowerCase(), data.id)
  }
  const categoryOf = (name: string | null) => (name ? catId.get(name.trim().toLowerCase()) ?? null : null)

  // productos nuevos
  const productIdByKey = new Map<string, string>()
  for (const p of plan.productCreates) {
    const slug = await uniqueSlug(slugify(p.nombre), async (s) => ((await c.from('products').select('id', { count: 'exact', head: true }).eq('slug', s)).count ?? 0) > 0)
    const { data, error } = await c
      .from('products')
      .insert({ nombre: p.nombre, slug, category_id: categoryOf(p.category), descripcion: p.descripcion, peso_g: p.peso_g, precio: p.precio, descuento_pct: p.descuento_pct, activo: p.activo, nuevo: p.nuevo, destacado: p.destacado, unidad: p.unidad, minimo: p.minimo, salto: p.salto })
      .select('id')
      .single()
    if (error || !data) {
      warnings.push(`No se pudo crear “${p.nombre}”.`)
      continue
    }
    productIdByKey.set(p.key, data.id)
  }

  // variantes nuevas
  const variantIdByKey = new Map<string, string>()
  const ordenBase = new Map<string, number>()
  for (const v of plan.variantCreates) {
    const productId = v.productId ?? (v.productKey ? productIdByKey.get(v.productKey) : undefined)
    if (!productId) continue
    const n = ordenBase.get(productId) ?? (await c.from('product_variants').select('id', { count: 'exact', head: true }).eq('product_id', productId)).count ?? 0
    ordenBase.set(productId, n + 1)
    const { data } = await c
      .from('product_variants')
      .insert({ product_id: productId, nombre_color: v.nombre_color, codigo_color: v.codigo_color, muestra_hex: v.muestra_hex, familia_color: v.familia_color, precio: v.precio, stock: v.stock, dias_entrega: v.dias_entrega, oculta: v.oculta, orden: n })
      .select('id')
      .single()
    if (data) variantIdByKey.set(v.key, data.id)
  }

  // actualizaciones
  for (const u of plan.productUpdates) {
    const { category, ...rest } = u.changes
    const patch: Record<string, unknown> = { ...rest }
    if (category !== undefined) patch.category_id = categoryOf(category)
    await c.from('products').update(patch).eq('id', u.id)
  }
  for (const u of plan.variantUpdates) await c.from('product_variants').update(u.changes).eq('id', u.id)

  // imágenes
  let images = 0
  for (const t of plan.imageUrls) {
    let productId: string | undefined
    let variantId: string | null = null
    if (t.target === 'product') productId = productIdByKey.get(t.key) ?? t.key
    else {
      variantId = variantIdByKey.get(t.key) ?? t.key
      const { data } = await c.from('product_variants').select('product_id').eq('id', variantId).maybeSingle()
      productId = data?.product_id
    }
    if (!productId) continue
    for (const url of t.urls) {
      const stored = await copyImage(c, url, `productos/${productId}`)
      if (!stored) {
        warnings.push(`No se pudo descargar ${url}`)
        continue
      }
      await c.from('product_images').insert({ product_id: productId, variant_id: variantId, url: stored, orden: 100 + images })
      images++
    }
  }

  return {
    categories: plan.newCategories.length,
    products: productIdByKey.size,
    variants: variantIdByKey.size,
    updates: plan.productUpdates.length + plan.variantUpdates.length,
    images,
    warnings,
  }
}
