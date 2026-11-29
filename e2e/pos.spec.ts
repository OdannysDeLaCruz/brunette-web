import { createClient } from '@supabase/supabase-js'
import { expect, test } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'

const env: Record<string, string> = {}
for (const line of readFileSync('.env.local', 'utf8').split('\n')) {
  const m = line.match(/^([A-Z_]+)="?(.*?)"?$/)
  if (m) env[m[1]] = m[2]
}
const service = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const email = `vendedora-e2e-${randomUUID()}@test.local`
const password = 'vendedora-e2e-123'

test.beforeAll(async () => {
  const { data, error } = await service.auth.admin.createUser({ email, password, email_confirm: true })
  if (error) throw error
  await service.from('staff').insert({ user_id: data.user.id, nombre: 'Vendedora E2E', rol: 'vendedor' })
  // las pruebas de integración dejan productos con el mismo nombre que el del seed: se ocultan para que la búsqueda sea única
  await service.from('products').update({ activo: false }).eq('nombre', 'Cabello Jumbo Premium').neq('slug', 'cabello-jumbo-premium')
  // una sola caja abierta en toda la base: se cierra cualquiera que haya quedado
  await service.from('cash_sessions').update({ cerrada_at: new Date().toISOString(), nota: 'cerrada por e2e' }).is('cerrada_at', null)
})

test('a seller opens the register, sells 2 Jumbo 1B in cash and closes with no difference', async ({ page }) => {
  await page.goto('/admin/login')
  await page.getByLabel('Correo').fill(email)
  await page.getByLabel('Contraseña').fill(password)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await page.waitForURL(/\/pos$/)

  // el admin no es para la vendedora
  await page.goto('/admin')
  await page.waitForURL(/\/pos$/)

  await expect(page.getByText('Abre la caja para vender')).toBeVisible()
  await page.getByRole('link', { name: 'Abrir caja' }).click()
  await page.getByLabel('Base en efectivo').fill('50000')
  await page.getByRole('button', { name: 'Abrir caja' }).click()
  await page.waitForURL(/\/pos$/)

  await page.getByLabel('Buscar producto').fill('jumbo')
  await page.getByRole('button', { name: /Cabello Jumbo Premium/ }).click()
  await page.getByRole('button', { name: 'Color 1B' }).click()
  const line = page.getByRole('listitem', { name: 'Cabello Jumbo Premium · 1B' })
  await line.getByRole('button', { name: 'Sumar uno' }).click()
  await page.getByRole('radio', { name: 'Efectivo' }).click()
  await page.getByRole('button', { name: 'Cobrar $37.800' }).click()
  await expect(page.getByText(/^V\d{4,}$/)).toBeVisible()
  await expect(page.getByRole('link', { name: /WhatsApp/ })).toHaveAttribute('href', /^https:\/\/wa\.me\/\?text=/)

  await page.getByRole('link', { name: 'Caja', exact: true }).click()
  await expect(page.getByText('$87.800').first()).toBeVisible()
  await page.getByLabel('Efectivo contado').fill('87800')
  await expect(page.getByText('Cuadra exacto')).toBeVisible()
  await page.getByRole('button', { name: 'Cerrar caja' }).click()
  await expect(page.getByText('Caja cerrada')).toBeVisible()
})
