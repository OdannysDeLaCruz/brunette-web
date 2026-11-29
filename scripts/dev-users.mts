/** Solo desarrollo: crea la admin y la vendedora de .env.dev-admin en el Supabase local. */
import { createClient } from '@supabase/supabase-js'
import { readFileSync } from 'node:fs'

const env: Record<string, string> = {}
for (const f of ['.env.local', '.env.dev-admin']) {
  for (const line of readFileSync(f, 'utf8').split('\n')) {
    const m = line.match(/^([A-Z_]+)="?(.*?)"?$/)
    if (m) env[m[1]] = m[2]
  }
}
const s = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const users = [
  { email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD, nombre: 'Administradora', rol: 'admin' },
  ...(env.SELLER_EMAIL ? [{ email: env.SELLER_EMAIL, password: env.SELLER_PASSWORD, nombre: 'Vendedora Demo', rol: 'vendedor' }] : []),
]
const { data: list } = await s.auth.admin.listUsers({ perPage: 1000 })
for (const u of users) {
  let user = list?.users.find((x) => x.email === u.email)
  if (!user) {
    const { data, error } = await s.auth.admin.createUser({ email: u.email, password: u.password, email_confirm: true })
    if (error) throw error
    user = data.user
  }
  const { error } = await s.from('staff').upsert({ user_id: user!.id, nombre: u.nombre, rol: u.rol, activo: true })
  if (error) throw error
  console.log(`ok ${u.rol}`)
}
