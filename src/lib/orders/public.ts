import type { SupabaseClient } from '@supabase/supabase-js'
import type { DeliveryType } from '@/lib/domain/delivery'
import type { Database } from '@/lib/supabase/types'

export type PublicOrder = {
  codigo: string
  items: { name: string; colorName: string | null; qty: number; lineTotal: number; backorderDays: number | null }[]
  subtotal: number
  deliveryType: DeliveryType
  freeDelivery: boolean
}

/** Vista pública de un pedido por su token. NUNCA incluye nombre, celular ni dirección. */
export async function fetchPublicOrder(client: SupabaseClient<Database>, token: string): Promise<PublicOrder | null> {
  if (!/^[0-9a-f]{32}$/.test(token)) return null
  const { data } = await client
    .from('orders')
    .select('codigo, subtotal, tipo_entrega, envio_gratis, order_items(nombre_snapshot, color_snapshot, cantidad, precio_unitario, dias_entrega, bajo_pedido)')
    .eq('token', token)
    .maybeSingle()
  if (!data) return null
  return {
    codigo: data.codigo,
    subtotal: data.subtotal,
    deliveryType: data.tipo_entrega,
    freeDelivery: data.envio_gratis,
    items: data.order_items.map((i) => ({
      name: i.nombre_snapshot,
      colorName: i.color_snapshot,
      qty: i.cantidad,
      lineTotal: i.cantidad * i.precio_unitario,
      backorderDays: i.bajo_pedido ? i.dias_entrega : null,
    })),
  }
}
