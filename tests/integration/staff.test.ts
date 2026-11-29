import { describe, expect, it } from 'vitest'
import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { createStaffCore, setStaffActive } from '@/lib/admin/team'
import { checkAdmin, checkStaff } from '@/lib/admin/check'
import { adminClient, anonKey, sellerClient, service, url } from './helpers'

const opts = { auth: { persistSession: false, autoRefreshToken: false } }

async function signIn(email: string, password: string) {
  const c = createClient(url, anonKey, opts)
  const { error } = await c.auth.signInWithPassword({ email, password })
  if (error) throw error
  return c
}

describe('staff roles', () => {
  it('an admin (created via helpers into staff) is admin and staff', async () => {
    const c = await adminClient()
    expect((await c.rpc('is_admin')).data).toBe(true)
    expect((await c.rpc('is_staff')).data).toBe(true)
    expect((await c.rpc('staff_role')).data).toBe('admin')
  })

  it('a seller created with createStaffCore is staff but not admin', async () => {
    const email = `v-${randomUUID()}@test.local`
    const r = await createStaffCore(service(), { nombre: 'Vendedora Uno', email, password: 'clave-segura-1', rol: 'vendedor' })
    expect(r.ok).toBe(true)
    const c = await signIn(email, 'clave-segura-1')
    expect((await c.rpc('is_admin')).data).toBe(false)
    expect((await c.rpc('is_staff')).data).toBe(true)
    expect((await c.rpc('staff_role')).data).toBe('vendedor')
  })

  it('deactivating a seller removes staff access immediately with the same session', async () => {
    const email = `v-${randomUUID()}@test.local`
    const r = await createStaffCore(service(), { nombre: 'Vendedora Dos', email, password: 'clave-segura-2', rol: 'vendedor' })
    if (!r.ok) throw new Error(r.error)
    const c = await signIn(email, 'clave-segura-2')
    expect((await c.rpc('is_staff')).data).toBe(true)
    await setStaffActive(service(), r.userId, false)
    expect((await c.rpc('is_staff')).data).toBe(false)
    expect((await c.rpc('staff_role')).data).toBe(null)
  })

  it('rejects a password shorter than 8 characters', async () => {
    const r = await createStaffCore(service(), { nombre: 'Corta', email: `v-${randomUUID()}@test.local`, password: '1234567', rol: 'vendedor' })
    expect(r.ok).toBe(false)
  })

  it('a seller cannot read other staff rows', async () => {
    await adminClient()
    const email = `v-${randomUUID()}@test.local`
    const r = await createStaffCore(service(), { nombre: 'Vendedora Tres', email, password: 'clave-segura-3', rol: 'vendedor' })
    if (!r.ok) throw new Error(r.error)
    const c = await signIn(email, 'clave-segura-3')
    const { data } = await c.from('staff').select('user_id')
    expect(data).toEqual([{ user_id: r.userId }])
  })

  it('checkAdmin rejects a seller; checkStaff returns her role and name', async () => {
    const c = await sellerClient()
    expect(await checkAdmin(c)).toBeNull()
    expect(await checkStaff(c)).toMatchObject({ rol: 'vendedor', nombre: 'Vendedora Test' })
  })
})
