'use server'

import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/admin/auth'
import { createStaffCore, setStaffActive, setStaffPassword, type StaffInput } from '@/lib/admin/team'
import { createAdminSupabase } from '@/lib/supabase/admin'

export async function createStaff(input: StaffInput) {
  await requireAdmin()
  const r = await createStaffCore(createAdminSupabase(), input)
  if (r.ok) revalidatePath('/admin/equipo')
  return r
}

export async function toggleStaff(userId: string, activo: boolean) {
  const { userId: me } = await requireAdmin()
  if (userId === me && !activo) return { ok: false, error: 'No puedes desactivar tu propia cuenta' }
  const r = await setStaffActive(createAdminSupabase(), userId, activo)
  revalidatePath('/admin/equipo')
  return r
}

export async function changePassword(userId: string, password: string) {
  await requireAdmin()
  return setStaffPassword(createAdminSupabase(), userId, password)
}
