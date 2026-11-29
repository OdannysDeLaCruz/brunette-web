import { expect, test } from '@playwright/test'

test('a customer orders 3 packs of 1B for home delivery through WhatsApp', async ({ page }) => {
  let waUrl = ''
  await page.route('https://wa.me/**', async (route) => {
    waUrl = route.request().url()
    await route.fulfill({ status: 200, contentType: 'text/html', body: '<p>WhatsApp</p>' })
  })

  await page.goto('/')
  await page.getByRole('link', { name: 'Cabello Jumbo Premium' }).first().click()
  await expect(page.getByRole('heading', { name: 'Cabello Jumbo Premium' })).toBeVisible()
  await page.getByRole('radio', { name: /^1B/ }).click()
  await page.getByRole('button', { name: 'Sumar uno' }).click()
  await page.getByRole('button', { name: 'Sumar uno' }).click()
  await page.getByRole('button', { name: 'Agregar +' }).click()
  await page.getByRole('link', { name: /Ver carrito/ }).click()

  await expect(page.getByRole('heading', { name: 'Tu carrito' })).toBeVisible()
  await page.getByRole('radio', { name: /Domicilio en Valledupar/ }).click()
  await page.getByLabel('Nombre').fill('Laura Pérez E2E')
  await page.getByLabel('Celular').fill('300 765 4321')
  await page.getByLabel('Dirección').fill('Cra 9 #12-34')
  await page.getByLabel('Barrio').fill('Novalito')
  await page.getByRole('checkbox', { name: /Autorizo/ }).check()
  await page.getByRole('button', { name: /Pedir por WhatsApp/ }).click()

  await page.waitForURL(/wa\.me/)
  const text = decodeURIComponent(new URL(waUrl).searchParams.get('text') ?? '')
  expect(waUrl).toMatch(/^https:\/\/wa\.me\/57\d{10}\?text=/)
  expect(text).toContain('Pedido #A1')
  expect(text).toContain('• 3 × Cabello Jumbo Premium — 1B — $56.700')
  expect(text).toContain('Entrega: Domicilio en Valledupar (valor por confirmar)')

  await page.goBack()
  await expect(page).toHaveURL(/\/pedido\/[0-9a-f]{32}$/)
  await expect(page.getByRole('heading', { name: /Tu pedido #A1\d+ está listo/ })).toBeVisible()
  const body = await page.locator('main').innerText()
  expect(body).not.toContain('Laura')
  expect(body).not.toContain('765 4321')
  expect(body).not.toContain('Cra 9')
})
