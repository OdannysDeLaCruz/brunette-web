import type { SupabaseClient } from '@supabase/supabase-js'

export type StaffSession = { userId: string; rol: 'admin' | 'vendedor'; nombre: string }

/** Devuelve el usuario si hay sesión válida y es admin; si no, null. */
export async function checkAdmin(client: SupabaseClient): Promise<{ userId: string } | null> {
  const s = await checkStaff(client)
  return s?.rol === 'admin' ? { userId: s.userId } : null
}

/** Devuelve el usuario y su rol si tiene un rol activo (admin o vendedora); si no, null. */
export async function checkStaff(client: SupabaseClient): Promise<StaffSession | null> {
  const { data } = await client.auth.getUser()
  if (!data.user) return null
  const { data: row } = await client.from('staff').select('nombre, rol, activo').eq('user_id', data.user.id).maybeSingle()
  if (!row || !row.activo) return null
  return { userId: data.user.id, rol: row.rol as StaffSession['rol'], nombre: row.nombre }
}
