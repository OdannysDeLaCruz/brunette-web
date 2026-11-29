import 'server-only'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { createServerSupabase } from '@/lib/supabase/server'
import { checkStaff } from './check'

/** Exige sesión de admin. Una vendedora va a /pos. Devuelve el cliente con la sesión (RLS como admin). */
export async function requireAdmin() {
  await connection()
  const supabase = await createServerSupabase()
  const s = await checkStaff(supabase)
  if (!s) redirect('/admin/login')
  if (s.rol !== 'admin') redirect('/pos')
  return { userId: s.userId, nombre: s.nombre, supabase }
}

/** Exige sesión de cualquier rol activo (admin o vendedora). */
export async function requireStaff() {
  await connection()
  const supabase = await createServerSupabase()
  const s = await checkStaff(supabase)
  if (!s) redirect('/admin/login')
  return { ...s, supabase }
}
