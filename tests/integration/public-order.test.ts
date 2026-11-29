import { describe, expect, it } from 'vitest'
import { fetchPublicOrder } from '@/lib/orders/public'
import { makeProduct, orderPayload, service } from './helpers'

describe('fetchPublicOrder', () => {
  it('returns items and totals but never personal data', async () => {
    const { product, variant } = await makeProduct({ stock: 5 })
    const { data } = await service().rpc('create_order', { payload: orderPayload([{ product_id: product.id, variant_id: variant.id, cantidad: 2 }]) })
    const o = (await fetchPublicOrder(service(), data![0].token))!
    expect(o.codigo).toBe(data![0].codigo)
    expect(o.items).toEqual([{ name: 'Producto', colorName: '1B', qty: 2, unit: 'unidad', lineTotal: 37800, backorderDays: null }])
    expect(o.subtotal).toBe(37800)
    expect(o.deliveryType).toBe('domicilio')
    const json = JSON.stringify(o)
    expect(json).not.toContain('Laura')
    expect(json).not.toContain('3001234567')
    expect(json).not.toContain('Cra 9')
  })

  it('carries the free-delivery flag', async () => {
    const { product, variant } = await makeProduct({ stock: 5 })
    const payload = { ...orderPayload([{ product_id: product.id, variant_id: variant.id, cantidad: 1 }]), envio_gratis: true }
    const { data } = await service().rpc('create_order', { payload })
    const o = (await fetchPublicOrder(service(), data![0].token))!
    expect(o.freeDelivery).toBe(true)
  })

  it('returns null for an unknown or malformed token', async () => {
    expect(await fetchPublicOrder(service(), 'a'.repeat(32))).toBeNull()
    expect(await fetchPublicOrder(service(), "x' or 1=1")).toBeNull()
  })
})
