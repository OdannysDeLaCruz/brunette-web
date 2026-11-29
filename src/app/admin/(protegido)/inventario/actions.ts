'use server'

import { revalidatePath, updateTag } from 'next/cache'
import type { EntryPayload } from '@/components/admin/EntryForm'
import { requireAdmin } from '@/lib/admin/auth'
import { fetchEntryCatalog } from '@/lib/admin/inventory'
import { parseEntriesCsv } from '@/lib/csv/entries'

const message = (e: { message?: string } | null) => {
  const m = e?.message ?? ''
  if (m.includes('forbidden')) return 'No tienes permiso.'
  if (m.includes('reason_required')) return 'Escribe el motivo.'
  if (m.includes('invalid_qty')) return 'La cantidad no es válida.'
  if (m.includes('invalid_cost')) return 'El costo no es válido.'
  return 'No se pudo guardar.'
}

export async function createEntry(p: EntryPayload): Promise<{ ok: boolean; error?: string; id?: string }> {
  const { supabase } = await requireAdmin()
  const { data, error } = await supabase.rpc('inventory_entry', { payload: { ...p, fecha: p.fecha || null } })
  if (error) return { ok: false, error: message(error) }
  updateTag('catalog')
  revalidatePath('/admin/inventario')
  return { ok: true, id: data as string }
}

export async function adjustStock(variantId: string, cantidad: number, motivo: string): Promise<{ ok: boolean; error?: string }> {
  const { supabase } = await requireAdmin()
  const { data, error } = await supabase.rpc('inventory_adjust', { p_variant: variantId, p_cantidad: cantidad, p_motivo: motivo })
  if (error) return { ok: false, error: message(error) }
  const r = data as { ok: boolean; error?: string; stock?: number }
  if (!r.ok) return { ok: false, error: `El stock quedaría negativo (hay ${r.stock}).` }
  updateTag('catalog')
  revalidatePath('/admin/inventario')
  return { ok: true }
}

export async function revalue(variantId: string, costo: number, motivo: string): Promise<{ ok: boolean; error?: string }> {
  const { supabase } = await requireAdmin()
  const { error } = await supabase.rpc('inventory_revalue', { p_variant: variantId, p_costo: costo, p_motivo: motivo })
  if (error) return { ok: false, error: message(error) }
  revalidatePath('/admin/inventario')
  return { ok: true }
}

export async function previewEntriesCsv(text: string) {
  const { supabase } = await requireAdmin()
  return parseEntriesCsv(text, await fetchEntryCatalog(supabase))
}
