import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'

function loadEnv() {
  if (process.env.NEXT_PUBLIC_SUPABASE_URL) return
  const text = readFileSync(new URL('../../.env.local', import.meta.url), 'utf8')
  for (const line of text.split('\n')) {
    const m = line.match(/^([A-Z_]+)="?(.*?)"?$/)
    if (m) process.env[m[1]] = m[2]
  }
}
loadEnv()

export const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
export const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
export const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

const opts = { auth: { persistSession: false, autoRefreshToken: false } }
export const anon = () => createClient(url, anonKey, opts)
export const service = () => createClient(url, serviceKey, opts)

async function staffClient(rol: 'admin' | 'vendedor'): Promise<SupabaseClient & { userId: string }> {
  const s = service()
  const email = `${rol}-${randomUUID()}@test.local`
  const password = 'test-password-123'
  const { data, error } = await s.auth.admin.createUser({ email, password, email_confirm: true })
  if (error) throw error
  const { error: e1 } = await s.from('staff').insert({ user_id: data.user.id, nombre: rol === 'admin' ? 'Admin Test' : 'Vendedora Test', rol })
  if (e1) throw e1
  const c = createClient(url, anonKey, opts)
  const { error: e2 } = await c.auth.signInWithPassword({ email, password })
  if (e2) throw e2
  return Object.assign(c, { userId: data.user.id })
}

/** Crea un usuario admin y devuelve un cliente autenticado como él. */
export const adminClient = () => staffClient('admin')

/** Crea una vendedora y devuelve un cliente autenticado como ella. */
export const sellerClient = () => staffClient('vendedor')

/** Crea un producto con una variante para pruebas aisladas. */
export async function makeProduct(opts: { stock: number; dias_entrega?: number | null; activo?: boolean; precio?: number }) {
  const s = service()
  const slug = `test-${randomUUID()}`
  const { data: p, error } = await s
    .from('products')
    .insert({ nombre: `Producto ${slug}`, slug, precio: opts.precio ?? 18900, activo: opts.activo ?? true })
    .select()
    .single()
  if (error) throw error
  const { data: v, error: e2 } = await s
    .from('product_variants')
    .insert({ product_id: p.id, nombre_color: 'Negro', codigo_color: '1B', stock: opts.stock, dias_entrega: opts.dias_entrega ?? null })
    .select()
    .single()
  if (e2) throw e2
  return { product: p, variant: v }
}

export function orderPayload(items: { product_id: string; variant_id: string; cantidad: number; bajo_pedido?: boolean }[], key = randomUUID()) {
  return {
    idempotency_key: key,
    nombre: 'Laura Pérez',
    celular: '3001234567',
    tipo_entrega: 'domicilio',
    direccion: 'Cra 9 #12-34',
    barrio: 'Novalito',
    subtotal: 18900 * items.reduce((a, i) => a + i.cantidad, 0),
    envio_gratis: false,
    items: items.map((i) => ({ ...i, nombre: 'Producto', color: '1B', precio_unitario: 18900, bajo_pedido: i.bajo_pedido ?? false, dias_entrega: i.bajo_pedido ? 5 : null })),
  }
}

/** Cierra cualquier caja abierta (solo una puede estar abierta a la vez en toda la base). */
export async function closeAnyOpenCash() {
  await service().from('cash_sessions').update({ cerrada_at: new Date().toISOString(), nota: 'cerrada por pruebas' }).is('cerrada_at', null)
}
