import type { SupabaseClient } from '@supabase/supabase-js'
import { bogotaDate } from '@/lib/domain/time'

export type Dashboard = {
  nuevosHoy: number
  ventasSemana: number
  pocoStock: { variantId: string; nombre: string; stock: number }[]
}

export async function fetchDashboard(client: SupabaseClient, now: Date): Promise<Dashboard> {
  const todayStart = new Date(`${bogotaDate(now)}T00:00:00-05:00`).toISOString()
  const weekAgo = new Date(now.getTime() - 7 * 24 * 3600 * 1000).toISOString()

  const [nuevos, ventas, stock] = await Promise.all([
    client.from('orders').select('id', { count: 'exact', head: true }).eq('estado', 'nuevo').gte('created_at', todayStart),
    client.from('orders').select('subtotal').in('estado', ['confirmado', 'entregado']).gte('created_at', weekAgo),
    client
      .from('product_variants')
      .select('id, stock, nombre_color, codigo_color, products!inner(nombre, activo)')
      .eq('activa', true)
      .eq('products.activo', true)
      .gt('stock', 0)
      .lte('stock', 3)
      .order('stock')
      .limit(20),
  ])

  type StockRow = { id: string; stock: number; nombre_color: string | null; codigo_color: string | null; products: { nombre: string } }
  return {
    nuevosHoy: nuevos.count ?? 0,
    ventasSemana: (ventas.data ?? []).reduce((s: number, o: { subtotal: number }) => s + o.subtotal, 0),
    pocoStock: ((stock.data ?? []) as unknown as StockRow[]).map((v) => ({
      variantId: v.id,
      nombre: [v.products.nombre, v.codigo_color ?? v.nombre_color].filter(Boolean).join(' · '),
      stock: v.stock,
    })),
  }
}
