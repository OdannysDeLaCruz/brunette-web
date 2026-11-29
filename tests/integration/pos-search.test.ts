import { describe, expect, it } from 'vitest'
import { fetchPosProducts, fetchTopProductIds } from '@/lib/pos/search'
import { adminClient, sellerClient, service } from './helpers'

describe('fetchPosProducts', () => {
  it('gives prices per customer type and never a cost field for the seller', async () => {
    const s = await sellerClient()
    const { data } = await s.from('products').select('id').eq('slug', 'cabello-jumbo-premium').single()
    const [p] = await fetchPosProducts(s, [data!.id], new Date('2026-11-29T15:00:00Z'))
    expect(p.variants[0].prices).toEqual({ publico: 18900, peinadora: 15000, mayorista: 13500 })
    expect(JSON.stringify(p)).not.toMatch(/cost/)
  })

  it('includes the cost when the admin passes the cost map', async () => {
    const a = await adminClient()
    const { data } = await a.from('products').select('id, product_variants(id, orden)').eq('slug', 'cabello-jumbo-premium').single()
    const v1 = data!.product_variants.find((v) => v.orden === 1)!
    const [p] = await fetchPosProducts(a, [data!.id], new Date(), new Map([[v1.id, 9000]]))
    expect(p.variants.find((v) => v.variantId === v1.id)!.cost).toBe(9000)
  })

  it('top products fall back to featured ones when there are no sales', async () => {
    const ids = await fetchTopProductIds(service(), 8)
    expect(ids.length).toBeGreaterThan(0)
  })
})
