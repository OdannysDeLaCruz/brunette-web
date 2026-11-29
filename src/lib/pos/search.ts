import type { SupabaseClient } from '@supabase/supabase-js'
import { listPrice, specialPricesOf, type CustomerType, type SpecialPricesRow } from '@/lib/domain/customer-price'
import type { Unit } from '@/lib/domain/units'

export type PosVariant = {
  variantId: string
  color: string | null
  hex: string | null
  stock: number
  prices: Record<CustomerType, number>
  /** solo viene para el admin */
  cost?: number | null
}

export type PosProduct = {
  productId: string
  nombre: string
  unidad: Unit
  minimo: number
  salto: number
  imagen: string | null
  variants: PosVariant[]
}

type ProductRow = {
  id: string
  nombre: string
  unidad: Unit
  minimo: number
  salto: number
  precio: number
  descuento_pct: number | null
  descuento_desde: string | null
  descuento_hasta: string | null
  product_special_prices: SpecialPricesRow
  product_images: { url: string; orden: number; variant_id: string | null }[]
  product_variants: { id: string; nombre_color: string | null; codigo_color: string | null; muestra_hex: string | null; precio: number | null; stock: number; orden: number; activa: boolean; oculta: boolean }[]
}

const SELECT =
  'id, nombre, unidad, minimo, salto, precio, descuento_pct, descuento_desde, descuento_hasta, product_special_prices(precio_peinadora, precio_mayorista), product_images(url, orden, variant_id), product_variants(id, nombre_color, codigo_color, muestra_hex, precio, stock, orden, activa, oculta)'

/**
 * Productos para el POS: precios de lista de los tres tipos de cliente y stock.
 * `costs` solo se pasa para el admin; para la vendedora el campo `cost` ni siquiera existe.
 */
export async function fetchPosProducts(client: SupabaseClient, ids: string[], now: Date, costs?: Map<string, number>): Promise<PosProduct[]> {
  if (!ids.length) return []
  const { data, error } = await client.from('products').select(SELECT).in('id', ids)
  if (error) throw error
  const byId = new Map(((data ?? []) as unknown as ProductRow[]).map((p) => [p.id, p]))
  return ids.flatMap((id) => {
    const row = byId.get(id)
    if (!row) return []
    const p = { ...row, ...specialPricesOf(row.product_special_prices) }
    const variants = p.product_variants
      .filter((v) => v.activa)
      .sort((a, b) => a.orden - b.orden)
      .map((v): PosVariant => {
        const prices = {
          publico: listPrice('publico', p, v, now),
          peinadora: listPrice('peinadora', p, v, now),
          mayorista: listPrice('mayorista', p, v, now),
        }
        const base = { variantId: v.id, color: v.oculta ? null : (v.codigo_color ?? v.nombre_color), hex: v.oculta ? null : v.muestra_hex, stock: v.stock, prices }
        return costs ? { ...base, cost: costs.get(v.id) ?? null } : base
      })
    if (!variants.length) return []
    const img = [...p.product_images].sort((a, b) => a.orden - b.orden)[0]?.url ?? null
    return [{ productId: p.id, nombre: p.nombre, unidad: p.unidad, minimo: p.minimo, salto: p.salto, imagen: img, variants }]
  })
}

/**
 * Accesos rápidos: los productos más vendidos en el POS en los últimos 30 días; si no hay ventas, los destacados.
 * Requiere un cliente que pueda leer sale_items (service role en el servidor): solo devuelve IDs, nunca costos.
 */
export async function fetchTopProductIds(serviceClient: SupabaseClient, limit: number): Promise<string[]> {
  const since = new Date(Date.now() - 30 * 86400_000).toISOString()
  const { data } = await serviceClient.from('sale_items').select('product_id, cantidad, unidad, sales!inner(created_at, anulada)').gte('sales.created_at', since).eq('sales.anulada', false).limit(5000)
  const count = new Map<string, number>()
  for (const r of data ?? []) count.set(r.product_id, (count.get(r.product_id) ?? 0) + (r.unidad === 'gramo' ? 1 : r.cantidad))
  const top = [...count.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id)
  if (top.length >= limit) return top.slice(0, limit)
  const { data: featured } = await serviceClient.from('products').select('id').eq('activo', true).order('destacado', { ascending: false }).order('nombre').limit(limit * 2)
  for (const f of featured ?? []) if (!top.includes(f.id)) top.push(f.id)
  return top.slice(0, limit)
}
