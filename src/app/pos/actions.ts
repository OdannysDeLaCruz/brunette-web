'use server'

import { revalidatePath, updateTag } from 'next/cache'
import type { SaleFailure } from '@/components/pos/PosRegister'
import type { SaleResult } from '@/components/pos/SaleReceipt'
import { requireStaff } from '@/lib/admin/auth'
import { cashError, type CloseInput } from '@/lib/pos/cash'
import type { SalePayload } from '@/lib/pos/sale'
import { fetchPosProducts, fetchTopProductIds, type PosProduct } from '@/lib/pos/search'
import { createAdminSupabase } from '@/lib/supabase/admin'

type Result = { ok: true } | { ok: false; error: string }

export async function openCash(base: number): Promise<Result> {
  const { supabase } = await requireStaff()
  const { error } = await supabase.rpc('cash_open', { p_base: base })
  if (error) return { ok: false, error: cashError(error) }
  revalidatePath('/pos', 'layout')
  return { ok: true }
}

export async function withdrawCash(tipo: 'gasto' | 'retiro', monto: number, motivo: string): Promise<Result> {
  const { supabase } = await requireStaff()
  const { error } = await supabase.rpc('cash_withdraw', { p_tipo: tipo, p_monto: monto, p_motivo: motivo })
  if (error) return { ok: false, error: cashError(error) }
  revalidatePath('/pos', 'layout')
  return { ok: true }
}

export async function closeCash(i: CloseInput): Promise<Result & { diferencia?: number }> {
  const { supabase } = await requireStaff()
  const { data, error } = await supabase.rpc('cash_close', { p_efectivo_contado: i.efectivo, p_nequi: i.nequi ?? undefined, p_daviplata: i.daviplata ?? undefined, p_nota: i.nota })
  if (error) return { ok: false, error: cashError(error) }
  revalidatePath('/pos', 'layout')
  return { ok: true, diferencia: (data as { diferencia: number }).diferencia }
}

// ---------- ventas ----------

async function costMap(supabase: Awaited<ReturnType<typeof requireStaff>>['supabase'], variantIds: string[]) {
  if (!variantIds.length) return new Map<string, number>()
  const { data } = await supabase.from('variant_costs').select('variant_id, costo_promedio').in('variant_id', variantIds)
  return new Map((data ?? []).map((c) => [c.variant_id, Number(c.costo_promedio)]))
}

/** Productos del POS: sin costos para la vendedora; con costo para el admin (aviso "Por debajo del costo"). */
async function posProducts(ids: string[]): Promise<PosProduct[]> {
  const { supabase, rol } = await requireStaff()
  const list = await fetchPosProducts(supabase, ids, new Date())
  if (rol !== 'admin') return list
  const costs = await costMap(supabase, list.flatMap((p) => p.variants.map((v) => v.variantId)))
  return list.map((p) => ({ ...p, variants: p.variants.map((v) => ({ ...v, cost: costs.get(v.variantId) ?? null })) }))
}

export async function searchForPos(q: string): Promise<PosProduct[]> {
  const { supabase } = await requireStaff()
  const term = q.trim().slice(0, 60)
  if (term.length < 2) return []
  const { data } = await supabase.rpc('search_products', { q: term })
  return posProducts(((data ?? []) as { id: string }[]).slice(0, 20).map((p) => p.id))
}

export async function quickProducts(): Promise<PosProduct[]> {
  await requireStaff()
  return posProducts(await fetchTopProductIds(createAdminSupabase(), 8))
}

export async function createSale(payload: SalePayload): Promise<SaleResult | SaleFailure> {
  const { supabase } = await requireStaff()
  const { data, error } = await supabase.rpc('pos_create_sale', { payload })
  if (error) return { ok: false, error: error.message.includes('forbidden') ? 'forbidden' : 'error' }
  const r = data as unknown as SaleResult | SaleFailure
  if (r.ok) {
    updateTag('catalog') // el stock cambió
    revalidatePath('/pos', 'layout')
  }
  return r
}

export async function voidSale(id: string, motivo: string): Promise<Result> {
  const { supabase, rol } = await requireStaff()
  if (rol !== 'admin') return { ok: false, error: 'Solo la administradora puede anular ventas.' }
  const { error } = await supabase.rpc('pos_void_sale', { p_sale: id, p_motivo: motivo })
  if (error) return { ok: false, error: error.message.includes('already_void') ? 'Esa venta ya estaba anulada.' : 'No se pudo anular.' }
  updateTag('catalog')
  revalidatePath('/pos', 'layout')
  return { ok: true }
}

export async function quickAdjust(variantId: string, cantidad: number, motivo: string): Promise<Result> {
  const { supabase, rol } = await requireStaff()
  if (rol !== 'admin') return { ok: false, error: 'Solo la administradora puede ajustar el stock.' }
  const { data, error } = await supabase.rpc('pos_quick_adjust', { p_variant: variantId, p_cantidad: cantidad, p_motivo: motivo })
  if (error || !(data as { ok?: boolean } | null)?.ok) return { ok: false, error: 'No se pudo ajustar.' }
  updateTag('catalog')
  return { ok: true }
}
