import type { SupabaseClient } from '@supabase/supabase-js'
import { activeDiscountPct, cardPrice, variantPrice } from '@/lib/domain/pricing'
import { bogotaDate } from '@/lib/domain/time'
import type { Unit } from '@/lib/domain/units'
import type { Database } from '@/lib/supabase/types'
import { variantLabel } from './color'
import type { CatalogFilter, HomeData, ProductDetailData, ProductSummary } from './types'

type Client = SupabaseClient<Database>

export const PRODUCT_SELECT =
  'id, nombre, slug, nuevo, destacado, precio, descuento_pct, descuento_desde, descuento_hasta, unidad, minimo, salto, created_at, category_id, categories(nombre, slug), product_variants(id, nombre_color, codigo_color, muestra_hex, familia_color, precio, stock, dias_entrega, orden, activa, oculta), product_images(url, orden, variant_id)'

type Row = {
  id: string
  nombre: string
  slug: string
  nuevo: boolean
  destacado: boolean
  precio: number
  descuento_pct: number | null
  descuento_desde: string | null
  descuento_hasta: string | null
  unidad: Unit
  minimo: number
  salto: number
  created_at: string
  category_id: string | null
  categories: { nombre: string; slug: string } | null
  product_variants: {
    id: string
    nombre_color: string | null
    codigo_color: string | null
    muestra_hex: string | null
    familia_color: string | null
    precio: number | null
    stock: number
    dias_entrega: number | null
    orden: number
    activa: boolean
    oculta: boolean
  }[]
  product_images: { url: string; orden: number; variant_id: string | null }[]
}

type Ranked = { summary: ProductSummary; destacado: boolean; createdAt: string }

function toSummary(r: Row, now: Date): Ranked | null {
  const variants = r.product_variants.filter((v) => v.activa).sort((a, b) => a.orden - b.orden)
  if (!variants.length) return null
  const pricing = { precio: r.precio, descuento_pct: r.descuento_pct, descuento_desde: r.descuento_desde, descuento_hasta: r.descuento_hasta, unidad: r.unidad }
  const images = [...r.product_images].sort((a, b) => a.orden - b.orden)
  return {
    destacado: r.destacado,
    createdAt: r.created_at,
    summary: {
      id: r.id,
      slug: r.slug,
      name: r.nombre,
      categoryName: r.categories?.nombre ?? null,
      categorySlug: r.categories?.slug ?? null,
      imageUrl: images[0]?.url ?? null,
      nuevo: r.nuevo,
      unit: r.unidad,
      min: r.minimo,
      step: r.salto,
      price: cardPrice(pricing, variants, now),
      variants: variants.map((v) => ({
        id: v.id,
        label: variantLabel(v),
        colorName: v.oculta ? null : v.nombre_color,
        swatchHex: v.muestra_hex,
        familia: v.familia_color,
        stock: v.stock,
        dias_entrega: v.dias_entrega,
        finalPrice: variantPrice(pricing, v, now).final,
      })),
    },
  }
}

async function fetchRows(client: Client, ids?: string[]): Promise<Row[]> {
  let q = client.from('products').select(PRODUCT_SELECT).eq('activo', true)
  if (ids) q = q.in('id', ids)
  const { data, error } = await q.order('nombre').limit(2000)
  if (error) throw error
  return (data ?? []) as unknown as Row[]
}

export async function fetchProducts(client: Client, f: CatalogFilter, now: Date): Promise<ProductSummary[]> {
  let rank: Map<string, number> | null = null
  let ids: string[] | undefined
  if (f.q?.trim()) {
    const { data, error } = await client.rpc('search_products', { q: f.q.trim() })
    if (error) throw error
    ids = (data ?? []).map((p) => p.id)
    rank = new Map(ids.map((id, i) => [id, i]))
    if (!ids.length) return []
  }

  let list = (await fetchRows(client, ids)).map((r) => toSummary(r, now)).filter((x): x is Ranked => x !== null)

  if (f.categorySlug) list = list.filter((x) => x.summary.categorySlug === f.categorySlug)
  if (f.familia) list = list.filter((x) => x.summary.variants.some((v) => v.familia === f.familia))
  if (f.disponibleHoy) list = list.filter((x) => x.summary.variants.some((v) => v.stock > 0))
  if (f.enDescuento) list = list.filter((x) => x.summary.price.pct > 0)

  const orden = f.orden ?? 'relevancia'
  list.sort((a, b) => {
    if (orden === 'precio_asc') return a.summary.price.final - b.summary.price.final
    if (orden === 'precio_desc') return b.summary.price.final - a.summary.price.final
    if (orden === 'nuevos') return b.createdAt.localeCompare(a.createdAt)
    if (rank) return rank.get(a.summary.id)! - rank.get(b.summary.id)!
    return Number(b.destacado) - Number(a.destacado) || a.summary.name.localeCompare(b.summary.name, 'es')
  })
  return list.map((x) => x.summary)
}

export async function fetchHomeData(client: Client, now: Date): Promise<HomeData> {
  const today = bogotaDate(now)
  const [banners, categories, rows] = await Promise.all([
    client.from('banners').select('id, imagen_url, titulo, subtitulo, sticker, enlace, desde, hasta').eq('activo', true).order('orden'),
    client.from('categories').select('id, nombre, slug, imagen_url').eq('activa', true).order('orden'),
    fetchRows(client),
  ])
  const all = rows.map((r) => toSummary(r, now)).filter((x): x is Ranked => x !== null)
  return {
    banners: (banners.data ?? [])
      .filter((b) => (!b.desde || b.desde <= today) && (!b.hasta || b.hasta >= today))
      .map(({ desde: _d, hasta: _h, ...b }) => b),
    categories: categories.data ?? [],
    enDescuento: all.filter((x) => x.summary.price.pct > 0).map((x) => x.summary).slice(0, 12),
    nuevos: all.filter((x) => x.summary.nuevo).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((x) => x.summary).slice(0, 12),
    destacados: all.filter((x) => x.destacado).map((x) => x.summary).slice(0, 12),
  }
}

export async function fetchProductDetail(
  client: Client,
  slug: string,
  now: Date,
): Promise<(ProductDetailData & { related: ProductSummary[] }) | null> {
  const { data, error } = await client
    .from('products')
    .select(`${PRODUCT_SELECT}, descripcion, peso_g`)
    .eq('slug', slug)
    .eq('activo', true)
    .maybeSingle()
  if (error) throw error
  if (!data) return null
  const r = data as unknown as Row & { descripcion: string; peso_g: number | null }
  const variants = r.product_variants.filter((v) => v.activa).sort((a, b) => a.orden - b.orden)
  if (!variants.length) return null

  const pricing = { precio: r.precio, descuento_pct: r.descuento_pct, descuento_desde: r.descuento_desde, descuento_hasta: r.descuento_hasta, unidad: r.unidad }
  const images = [...r.product_images].sort((a, b) => a.orden - b.orden)
  const general = images.filter((i) => !i.variant_id).map((i) => i.url)

  let related: ProductSummary[] = []
  if (r.category_id) {
    const { data: rel } = await client.from('products').select(PRODUCT_SELECT).eq('activo', true).eq('category_id', r.category_id).neq('id', r.id).limit(12)
    related = ((rel ?? []) as unknown as Row[])
      .map((x) => toSummary(x, now))
      .filter((x): x is Ranked => x !== null)
      .sort((a, b) => Number(b.destacado) - Number(a.destacado))
      .slice(0, 4)
      .map((x) => x.summary)
  }

  return {
    id: r.id,
    slug: r.slug,
    name: r.nombre,
    categoryName: r.categories?.nombre ?? null,
    categorySlug: r.categories?.slug ?? null,
    descripcion: r.descripcion,
    peso_g: r.peso_g,
    pct: activeDiscountPct(pricing, now),
    hasColors: !(variants.length === 1 && variants[0].oculta),
    unit: r.unidad,
    min: r.minimo,
    step: r.salto,
    images: general,
    variants: variants.map((v) => {
      const price = variantPrice(pricing, v, now)
      return {
        id: v.id,
        label: variantLabel(v),
        colorName: v.oculta ? null : v.nombre_color,
        swatchHex: v.muestra_hex,
        stock: v.stock,
        dias_entrega: v.dias_entrega,
        finalPrice: price.final,
        originalPrice: price.original,
        images: images.filter((i) => i.variant_id === v.id).map((i) => i.url),
      }
    }),
    related,
  }
}
