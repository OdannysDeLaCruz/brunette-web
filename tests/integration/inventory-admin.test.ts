import { randomUUID } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { fetchInventory, fetchKardex } from '@/lib/admin/inventory'
import { adminClient, makeProduct } from './helpers'

describe('fetchInventory', () => {
  it('values stock at average cost and computes margins per customer type', async () => {
    const c = await adminClient()
    const { variant } = await makeProduct({ stock: 0, precio: 18900 })
    await c.rpc('inventory_entry', { payload: { idempotency_key: randomUUID(), items: [{ variant_id: variant.id, cantidad: 10, costo_unitario: 9450 }] } })
    const rows = await fetchInventory(c, {})
    const row = rows.find((r) => r.variantId === variant.id)!
    expect(row).toMatchObject({ stock: 10, costo: 9450, valor: 94500, precios: { publico: 18900, peinadora: 18900, mayorista: 18900 } })
    expect(row.margenes).toEqual({ publico: 50, peinadora: 50, mayorista: 50 })
  })

  it('sinCosto keeps only variants without cost', async () => {
    const c = await adminClient()
    const { variant } = await makeProduct({ stock: 3 })
    const rows = await fetchInventory(c, { sinCosto: true })
    expect(rows.length).toBeGreaterThan(0)
    expect(rows.every((r) => r.costo === null && r.valor === null && r.margenes === null)).toBe(true)
    expect(rows.some((r) => r.variantId === variant.id)).toBe(true)
  })

  it('kardex lists movements newest first with the user name', async () => {
    const c = await adminClient()
    const { variant } = await makeProduct({ stock: 2 })
    await c.rpc('inventory_adjust', { p_variant: variant.id, p_cantidad: -1, p_motivo: 'daño' })
    const k = await fetchKardex(c, variant.id, 1)
    expect(k.rows.map((m) => [m.tipo, m.cantidad, m.stock_resultante])).toEqual([
      ['ajuste', -1, 1],
      ['inicial', 2, 2],
    ])
    expect(k.rows[0].usuario).toBe('Admin Test')
  })
})
