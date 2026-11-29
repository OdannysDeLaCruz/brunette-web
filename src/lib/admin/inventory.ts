import type { SupabaseClient } from '@supabase/supabase-js'
import { listPrice, specialPricesOf, type CustomerType, type SpecialPricesRow } from '@/lib/domain/customer-price'
import { variantLabel, type EntryCatalog } from '@/lib/csv/entries'

export type InventoryFilter = { categoria?: string; poco?: boolean; sinCosto?: boolean; q?: string }
type ByType = Record<CustomerType, number>

export type InventoryRow = {
  variantId: string
  productId: string
  producto: string
  color: string | null
  unidad: 'unidad' | 'gramo'
  stock: number
  costo: number | null
  valor: number | null
  precios: ByType
  margenes: ByType | null
}

/** Poco stock: 5 unidades o menos; 500 g o menos para productos por peso. */
export const lowStock = (stock: number, unidad: 'unidad' | 'gramo') => stock <= (unidad === 'gramo' ? 500 : 5)

const margin = (price: number, cost: number) => (price > 0 ? Math.round(((price - cost) / price) * 1000) / 10 : 0)

type VariantJoin = {
  id: string
  nombre_color: string | null
  codigo_color: string | null
  precio: number | null
  stock: number
  orden: number
  products: {
    id: string
    nombre: string
    unidad: 'unidad' | 'gramo'
    precio: number
    descuento_pct: number | null
    descuento_desde: string | null
    descuento_hasta: string | null
    product_special_prices: SpecialPricesRow
    category_id: string | null
  }
  variant_costs: { costo_promedio: number | string } | null
}

export async function fetchInventory(client: SupabaseClient, filter: InventoryFilter, now = new Date()): Promise<InventoryRow[]> {
  const { data, error } = await client
    .from('product_variants')
    .select(
      'id, nombre_color, codigo_color, precio, stock, orden, products!inner(id, nombre, unidad, precio, descuento_pct, descuento_desde, descuento_hasta, product_special_prices(precio_peinadora, precio_mayorista), category_id), variant_costs(costo_promedio)',
    )
    .eq('activa', true)
    .limit(20000)
  if (error) throw error
  const q = filter.q?.trim().toLowerCase()
  const rows = ((data ?? []) as unknown as VariantJoin[])
    .filter((v) => !filter.categoria || v.products.category_id === filter.categoria)
    .filter((v) => !q || v.products.nombre.toLowerCase().includes(q))
    .map((v): InventoryRow => {
      const p = { ...v.products, ...specialPricesOf(v.products.product_special_prices) }
      const costo = v.variant_costs ? Number(v.variant_costs.costo_promedio) : null
      const precios = {
        publico: listPrice('publico', p, v, now),
        peinadora: listPrice('peinadora', p, v, now),
        mayorista: listPrice('mayorista', p, v, now),
      }
      return {
        variantId: v.id,
        productId: p.id,
        producto: p.nombre,
        color: v.codigo_color ?? v.nombre_color,
        unidad: p.unidad,
        stock: v.stock,
        costo,
        valor: costo === null ? null : Math.round(v.stock * costo),
        precios,
        margenes: costo === null ? null : { publico: margin(precios.publico, costo), peinadora: margin(precios.peinadora, costo), mayorista: margin(precios.mayorista, costo) },
      }
    })
    .filter((r) => !filter.sinCosto || r.costo === null)
    .filter((r) => !filter.poco || lowStock(r.stock, r.unidad))
  return rows.sort((a, b) => a.producto.localeCompare(b.producto, 'es') || (a.color ?? '').localeCompare(b.color ?? '', 'es'))
}

export type KardexRow = {
  id: string
  created_at: string
  tipo: string
  cantidad: number
  costo_unitario: number | null
  precio_unitario: number | null
  ref_tipo: string | null
  ref_id: string | null
  motivo: string | null
  stock_resultante: number
  usuario: string | null
}

export const KARDEX_PAGE = 50

export async function fetchKardex(client: SupabaseClient, variantId: string, page: number): Promise<{ rows: KardexRow[]; hasMore: boolean }> {
  const from = (Math.max(1, page) - 1) * KARDEX_PAGE
  const { data, error } = await client
    .from('inventory_movements')
    .select('id, created_at, tipo, cantidad, costo_unitario, precio_unitario, ref_tipo, ref_id, motivo, stock_resultante, user_id')
    .eq('variant_id', variantId)
    .order('created_at', { ascending: false })
    .range(from, from + KARDEX_PAGE)
  if (error) throw error
  const list = data ?? []
  const ids = [...new Set(list.map((m) => m.user_id).filter(Boolean))] as string[]
  const { data: staff } = ids.length ? await client.from('staff').select('user_id, nombre').in('user_id', ids) : { data: [] }
  const names = new Map((staff ?? []).map((s) => [s.user_id, s.nombre]))
  return {
    hasMore: list.length > KARDEX_PAGE,
    rows: list.slice(0, KARDEX_PAGE).map(({ user_id, ...m }) => ({
      ...m,
      costo_unitario: m.costo_unitario === null ? null : Number(m.costo_unitario),
      precio_unitario: m.precio_unitario === null ? null : Number(m.precio_unitario),
      usuario: user_id ? (names.get(user_id) ?? null) : null,
    })),
  }
}

/** Variantes activas para elegir en una entrada o un ajuste (con stock y costo actuales). */
export async function fetchEntryOptions(client: SupabaseClient) {
  const rows = await fetchInventory(client, {})
  return rows.map((r) => ({ variantId: r.variantId, label: r.color ? `${r.producto} · ${r.color}` : r.producto, unidad: r.unidad, stock: r.stock, costo: r.costo }))
}

/** Catálogo mínimo para resolver filas del CSV de entradas. */
export async function fetchEntryCatalog(client: SupabaseClient): Promise<EntryCatalog> {
  const [{ data: products }, { data: variants }] = await Promise.all([
    client.from('products').select('id, nombre, unidad').limit(10000),
    client.from('product_variants').select('id, product_id, nombre_color, codigo_color').eq('activa', true).limit(50000),
  ])
  return { products: (products ?? []) as EntryCatalog['products'], variants: variants ?? [] }
}

export { variantLabel }
