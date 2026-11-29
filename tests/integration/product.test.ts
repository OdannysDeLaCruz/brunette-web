import { describe, expect, it } from 'vitest'
import { fetchProductDetail } from '@/lib/catalog/fetch'
import { anon } from './helpers'

const now = new Date('2026-12-01T12:00:00Z')

describe('fetchProductDetail', () => {
  it('returns null for a product without active variants', async () => {
    expect(await fetchProductDetail(anon(), 'producto-retirado', now)).toBeNull()
  })

  it('returns null for unknown slugs', async () => {
    expect(await fetchProductDetail(anon(), 'no-existe', now)).toBeNull()
  })

  it('returns variants in order with own prices and related products', async () => {
    const p = (await fetchProductDetail(anon(), 'cabello-jumbo-premium', now))!
    expect(p.variants.map((v) => v.label)).toEqual(['1B', '27', '613', 'BUG'])
    expect(p.variants[1]).toMatchObject({ finalPrice: 22000, stock: 12 })
    expect(p.hasColors).toBe(true)
    expect(p.related.length).toBeGreaterThan(0)
    expect(p.related.length).toBeLessThanOrEqual(4)
    expect(p.related.every((r) => r.categorySlug === 'trenzas' && r.slug !== p.slug)).toBe(true)
  })

  it('applies the discount to every variant', async () => {
    const p = (await fetchProductDetail(anon(), 'ombre-miel-1b-27', now))!
    expect(p.pct).toBe(15)
    expect(p.variants[0]).toMatchObject({ finalPrice: 20800, originalPrice: 24500 })
  })

  it('single hidden variant means no colors', async () => {
    const p = (await fetchProductDetail(anon(), 'gel-edge-control', now))!
    expect(p.hasColors).toBe(false)
    expect(p.variants).toHaveLength(1)
  })
})
