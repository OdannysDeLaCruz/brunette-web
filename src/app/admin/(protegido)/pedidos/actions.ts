'use server'

import { updateTag } from 'next/cache'
import type { OrderStatus, StatusResult } from '@/components/admin/OrderStatusControl'
import { requireAdmin } from '@/lib/admin/auth'
import type { PaymentMethod } from '@/lib/pos/cash'

export async function changeOrderStatus(orderId: string, status: OrderStatus, force = false, medio?: PaymentMethod): Promise<StatusResult> {
  const { supabase } = await requireAdmin()
  const { data, error } = await supabase.rpc('set_order_status', { p_order: orderId, p_status: status, p_force: force, p_medio_pago: medio })
  if (error || !data) return { ok: false, error: 'error', shortages: [] }
  const r = data as unknown as StatusResult
  if (r.ok) updateTag('catalog') // el stock cambió
  return r
}

export async function updateOrderShipping(orderId: string, d: { valor_envio: number | null; nota_interna: string | null }) {
  const { supabase } = await requireAdmin()
  if (d.valor_envio != null && (!Number.isInteger(d.valor_envio) || d.valor_envio < 0)) return { ok: false }
  const { error } = await supabase.from('orders').update(d).eq('id', orderId)
  return { ok: !error }
}
