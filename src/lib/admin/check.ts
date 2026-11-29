import type { SupabaseClient } from '@supabase/supabase-js'

/** Devuelve el usuario si hay sesión válida y es admin; si no, null. */
export async function checkAdmin(client: SupabaseClient): Promise<{ userId: string } | null> {
  const { data } = await client.auth.getUser()
  if (!data.user) return null
  const { data: isAdmin } = await client.rpc('is_admin')
  return isAdmin ? { userId: data.user.id } : null
}
