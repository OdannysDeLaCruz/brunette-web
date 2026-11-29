import 'server-only'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { createServerSupabase } from '@/lib/supabase/server'
import { checkAdmin } from './check'

/** Exige sesión de admin. Devuelve el cliente con la sesión (RLS como admin). */
export async function requireAdmin() {
  await connection()
  const supabase = await createServerSupabase()
  const admin = await checkAdmin(supabase)
  if (!admin) redirect('/admin/login')
  return { userId: admin.userId, supabase }
}
