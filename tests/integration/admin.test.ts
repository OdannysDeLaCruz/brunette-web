import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { checkAdmin } from '@/lib/admin/check'
import { fetchDashboard } from '@/lib/admin/dashboard'
import { adminClient, anon, anonKey, makeProduct, orderPayload, service, url } from './helpers'

async function plainUser() {
  const email = `user-${randomUUID()}@test.local`
  await service().auth.admin.createUser({ email, password: 'test-password-123', email_confirm: true })
  const c = createClient(url, anonKey, { auth: { persistSession: false } })
  await c.auth.signInWithPassword({ email, password: 'test-password-123' })
  return c
}

describe('checkAdmin', () => {
  it('returns null without a session', async () => {
    expect(await checkAdmin(anon())).toBeNull()
  })
  it('returns null for a signed-in user who is not admin', async () => {
    expect(await checkAdmin(await plainUser())).toBeNull()
  })
  it('returns the user id for an admin', async () => {
    const r = await checkAdmin(await adminClient())
    expect(r?.userId).toMatch(/^[0-9a-f-]{36}$/)
  })
})

describe('fetchDashboard', () => {
  it('counts only confirmed and delivered orders in weekly sales, and lists low stock', async () => {
    const admin = await adminClient()
    const before = await fetchDashboard(admin, new Date())
    const { product, variant } = await makeProduct({ stock: 10 })
    const s = service()
    const mk = async () => (await s.rpc('create_order', { payload: orderPayload([{ product_id: product.id, variant_id: variant.id, cantidad: 1 }]) })).data![0].codigo
    const c1 = await mk()
    await mk()
    const id1 = (await s.from('orders').select('id').eq('codigo', c1).single()).data!.id
    await admin.rpc('set_order_status', { p_order: id1, p_status: 'confirmado' })

    const after = await fetchDashboard(admin, new Date())
    expect(after.ventasSemana - before.ventasSemana).toBe(18900)
    expect(after.nuevosHoy - before.nuevosHoy).toBe(1)

    const low = await makeProduct({ stock: 2 })
    const d = await fetchDashboard(admin, new Date())
    expect(d.pocoStock.some((x) => x.variantId === low.variant.id && x.stock === 2)).toBe(true)
    expect(d.pocoStock.every((x) => x.stock > 0 && x.stock <= 3)).toBe(true)
  })
})
