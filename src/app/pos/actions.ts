'use server'

import { revalidatePath } from 'next/cache'
import { requireStaff } from '@/lib/admin/auth'
import { cashError, type CloseInput } from '@/lib/pos/cash'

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
