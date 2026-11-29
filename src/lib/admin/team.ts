import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'

export type StaffRole = 'admin' | 'vendedor'

export type StaffRow = { userId: string; nombre: string; email: string | null; rol: StaffRole; activo: boolean }

const staffSchema = z.object({
  nombre: z.string().trim().min(2, 'Escribe el nombre'),
  email: z.string().trim().toLowerCase().email('Correo no válido'),
  password: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres'),
  rol: z.enum(['admin', 'vendedor']),
})

export type StaffInput = z.input<typeof staffSchema>

/** Crea un usuario de Auth y su fila en staff. Requiere el cliente service role. */
export async function createStaffCore(
  service: SupabaseClient,
  input: StaffInput,
): Promise<{ ok: true; userId: string } | { ok: false; error: string }> {
  const v = staffSchema.safeParse(input)
  if (!v.success) return { ok: false, error: v.error.issues[0]?.message ?? 'Datos no válidos' }
  const { nombre, email, password, rol } = v.data
  const { data, error } = await service.auth.admin.createUser({ email, password, email_confirm: true })
  if (error || !data.user) {
    return { ok: false, error: /already|registered|exists/i.test(error?.message ?? '') ? 'Ya existe un usuario con ese correo' : 'No se pudo crear el usuario' }
  }
  const { error: e2 } = await service.from('staff').insert({ user_id: data.user.id, nombre, rol })
  if (e2) {
    await service.auth.admin.deleteUser(data.user.id)
    return { ok: false, error: 'No se pudo crear el usuario' }
  }
  return { ok: true, userId: data.user.id }
}

export async function setStaffActive(service: SupabaseClient, userId: string, activo: boolean) {
  const { error } = await service.from('staff').update({ activo }).eq('user_id', userId)
  return { ok: !error }
}

export async function setStaffPassword(service: SupabaseClient, userId: string, password: string) {
  if (password.length < 8) return { ok: false as const, error: 'La contraseña debe tener al menos 8 caracteres' }
  const { error } = await service.auth.admin.updateUserById(userId, { password })
  return error ? { ok: false as const, error: 'No se pudo cambiar la contraseña' } : { ok: true as const }
}

export async function listStaff(service: SupabaseClient): Promise<StaffRow[]> {
  const [{ data: rows }, { data: users }] = await Promise.all([
    service.from('staff').select('user_id, nombre, rol, activo').order('created_at'),
    service.auth.admin.listUsers({ perPage: 1000 }),
  ])
  const emails = new Map((users?.users ?? []).map((u) => [u.id, u.email ?? null]))
  return (rows ?? []).map((r) => ({ userId: r.user_id, nombre: r.nombre, email: emails.get(r.user_id) ?? null, rol: r.rol as StaffRole, activo: r.activo }))
}
