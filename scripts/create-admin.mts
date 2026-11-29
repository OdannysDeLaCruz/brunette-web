/**
 * Crea (o promueve) un usuario administrador.
 * Uso: pnpm admin:create correo@ejemplo.com
 * Lee NEXT_PUBLIC_SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY de .env.local o del entorno.
 */
import { createClient } from '@supabase/supabase-js'
import { existsSync, readFileSync } from 'node:fs'
import { createInterface } from 'node:readline/promises'

if (existsSync('.env.local')) {
  for (const line of readFileSync('.env.local', 'utf8').split('\n')) {
    const m = line.match(/^([A-Z_]+)="?(.*?)"?$/)
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2]
  }
}

const email = process.argv[2]
if (!email) {
  console.error('Uso: pnpm admin:create correo@ejemplo.com')
  process.exit(1)
}

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false },
})

const rl = createInterface({ input: process.stdin, output: process.stdout })
const password = await rl.question('Contraseña (mínimo 8 caracteres): ')
rl.close()
if (password.length < 8) {
  console.error('La contraseña debe tener al menos 8 caracteres.')
  process.exit(1)
}

const { data: list } = await supabase.auth.admin.listUsers({ perPage: 1000 })
let user = list?.users.find((u) => u.email === email)
if (user) {
  await supabase.auth.admin.updateUserById(user.id, { password })
} else {
  const { data, error } = await supabase.auth.admin.createUser({ email, password, email_confirm: true })
  if (error) throw error
  user = data.user
}
const { error } = await supabase.from('staff').upsert({ user_id: user!.id, nombre: email, rol: 'admin', activo: true })
if (error) throw error
console.log(`✓ ${email} ahora es administrador.`)
