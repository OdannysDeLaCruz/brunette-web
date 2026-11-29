import type { SupabaseClient } from '@supabase/supabase-js'
import { slugify, uniqueSlug } from '@/lib/admin/slug'
import { specialPricesOf, type SpecialPricesRow } from '@/lib/domain/customer-price'
import type { ExistingCatalog, ImportPlan } from './plan-import'

type Client = SupabaseClient

export async function loadCatalog(c: Client): Promise<ExistingCatalog> {
  const [cats, prods, vars, imgs, costs] = await Promise.all([
    c.from('categories').select('id, nombre'),
    c.from('products').select('id, nombre, descripcion, peso_g, precio, descuento_pct, activo, nuevo, destacado, unidad, minimo, salto, product_special_prices(precio_peinadora, precio_mayorista), categories(nombre)').order('nombre').limit(10000),
    c.from('product_variants').select('id, product_id, nombre_color, codigo_color, muestra_hex, familia_color, precio, stock, dias_entrega, oculta, orden').eq('activa', true).order('orden').limit(50000),
    c.from('product_images').select('product_id, variant_id, url').order('orden').limit(50000),
    c.from('variant_costs').select('variant_id, costo_promedio').limit(50000),
  ])
  const costOf = new Map((costs.data ?? []).map((x) => [x.variant_id, Number(x.costo_promedio)]))
  return {
    categories: cats.data ?? [],
    products: (prods.data ?? []).map(({ categories, product_special_prices, ...p }) => ({
      ...p,
      ...specialPricesOf(product_special_prices as unknown as SpecialPricesRow),
      unidad: p.unidad as 'unidad' | 'gramo',
      categoryName: (categories as unknown as { nombre: string } | null)?.nombre ?? null,
    })),
    variants: (vars.data ?? []).map(({ orden: _o, ...v }) => ({ ...v, costo: costOf.get(v.id) ?? null })),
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
    if (p.precio_peinadora != null || p.precio_mayorista != null)
      await c.from('product_special_prices').insert({ product_id: data.id, precio_peinadora: p.precio_peinadora, precio_mayorista: p.precio_mayorista })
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
      .insert({ product_id: productId, nombre_color: v.nombre_color, codigo_color: v.codigo_color, muestra_hex: v.muestra_hex, familia_color: v.familia_color, precio: v.precio, stock: 0, dias_entrega: v.dias_entrega, oculta: v.oculta, orden: n })
      .select('id')
      .single()
    if (!data) continue
    variantIdByKey.set(v.key, data.id)
    // el costo va antes del stock para que el movimiento inicial lo copie
    if (v.costo != null) await c.from('variant_costs').insert({ variant_id: data.id, costo_promedio: v.costo })
    if (v.stock > 0) await c.rpc('inventory_adjust', { p_variant: data.id, p_cantidad: v.stock, p_motivo: 'stock inicial por CSV', p_tipo: 'inicial' })
  }

  // actualizaciones
  for (const u of plan.productUpdates) {
    const { category, precio_peinadora, precio_mayorista, ...rest } = u.changes
    const patch: Record<string, unknown> = { ...rest }
    if (category !== undefined) patch.category_id = categoryOf(category)
    if (Object.keys(patch).length) await c.from('products').update(patch).eq('id', u.id)
    if (precio_peinadora !== undefined || precio_mayorista !== undefined) {
      const special: Record<string, unknown> = { product_id: u.id }
      if (precio_peinadora !== undefined) special.precio_peinadora = precio_peinadora
      if (precio_mayorista !== undefined) special.precio_mayorista = precio_mayorista
      await c.from('product_special_prices').upsert(special, { onConflict: 'product_id' })
    }
  }
  const { data: current } = plan.variantUpdates.length
    ? await c.from('product_variants').select('id, stock').in('id', plan.variantUpdates.map((u) => u.id))
    : { data: [] }
  const stockNow = new Map((current ?? []).map((v) => [v.id, v.stock as number]))
  for (const u of plan.variantUpdates) {
    const { stock, ...rest } = u.changes
    if (Object.keys(rest).length) await c.from('product_variants').update(rest).eq('id', u.id)
    // el stock no se escribe directo: queda como ajuste por la diferencia, al costo vigente
    const diff = stock === undefined ? 0 : stock - (stockNow.get(u.id) ?? stock)
    if (diff !== 0) {
      const { data: r } = await c.rpc('inventory_adjust', { p_variant: u.id, p_cantidad: diff, p_motivo: 'ajuste por CSV' })
      if (!(r as { ok?: boolean } | null)?.ok) warnings.push('No se pudo ajustar el stock de una variante (quedaría negativo).')
    }
  }
  for (const ch of plan.costChanges) {
    const { error } = await c.rpc('inventory_revalue', { p_variant: ch.variantId, p_costo: ch.to, p_motivo: 'revalorización por CSV' })
    if (error) warnings.push('No se pudo actualizar un costo.')
  }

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
    updates: plan.productUpdates.length + plan.variantUpdates.length + plan.costChanges.length,
    images,
    warnings,
  }
}
