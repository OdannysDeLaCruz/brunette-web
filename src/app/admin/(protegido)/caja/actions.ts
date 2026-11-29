'use server'

import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/admin/auth'
import { cashError } from '@/lib/pos/cash'

export async function correctCash(sessionId: string, efectivo: number, nota: string): Promise<{ ok: boolean; error?: string }> {
  const { supabase } = await requireAdmin()
  const { error } = await supabase.rpc('cash_correct', { p_session: sessionId, p_efectivo_contado: efectivo, p_nota: nota })
  if (error) return { ok: false, error: cashError(error) }
  revalidatePath('/admin/caja')
  return { ok: true }
}
