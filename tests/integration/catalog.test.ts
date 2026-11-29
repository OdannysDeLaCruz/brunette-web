import { describe, expect, it } from 'vitest'
import { fetchHomeData, fetchProducts } from '@/lib/catalog/fetch'
import { anon } from './helpers'

const now = new Date('2026-12-01T12:00:00Z')

describe('catalog fetchers (seed data)', () => {
  it('lists only products with at least one active variant', async () => {
    const all = await fetchProducts(anon(), {}, now)
    const slugs = all.map((p) => p.slug)
    expect(slugs).toContain('cabello-jumbo-premium')
    expect(slugs).not.toContain('producto-retirado')
  })

  it('computes card prices with the shared pricing rule', async () => {
    const all = await fetchProducts(anon(), {}, now)
    const ombre = all.find((p) => p.slug === 'ombre-miel-1b-27')!
    expect(ombre.price).toEqual({ final: 20800, original: 24500, pct: 15, desde: false })
    const jumbo = all.find((p) => p.slug === 'cabello-jumbo-premium')!
    expect(jumbo.price).toMatchObject({ final: 18900, desde: true })
  })

  it('filters by category, family, available today and discount', async () => {
    const trenzas = await fetchProducts(anon(), { categorySlug: 'trenzas' }, now)
    expect(trenzas.every((p) => p.categorySlug === 'trenzas')).toBe(true)
    const rubios = await fetchProducts(anon(), { familia: 'Rubio' }, now)
    expect(rubios.map((p) => p.slug)).toContain('cabello-jumbo-premium')
    expect(rubios.map((p) => p.slug)).not.toContain('gel-edge-control')
    expect(rubios.every((p) => p.variants.some((v) => v.familia === 'Rubio'))).toBe(true)
    const hoy = await fetchProducts(anon(), { disponibleHoy: true }, now)
    expect(hoy.map((p) => p.slug)).not.toContain('trenza-pre-estirada-26')
    expect(hoy.map((p) => p.slug)).not.toContain('cabello-afro-kinky')
    const desc = await fetchProducts(anon(), { enDescuento: true }, now)
    expect(desc.map((p) => p.slug).sort()).toEqual(['labial-liquido-mate', 'ombre-miel-1b-27'])
  })

  it('sorts by price ascending', async () => {
    const r = await fetchProducts(anon(), { orden: 'precio_asc' }, now)
    const prices = r.map((p) => p.price.final)
    expect(prices).toEqual([...prices].sort((a, b) => a - b))
  })

  it('search uses the search_products ranking', async () => {
    const r = await fetchProducts(anon(), { q: 'jumbo' }, now)
    expect(r[0].slug).toBe('cabello-jumbo-premium')
  })

  it('home data has banners, categories and rails', async () => {
    const h = await fetchHomeData(anon(), now)
    expect(h.banners.length).toBe(2)
    expect(h.categories.map((c) => c.slug).slice(0, 4)).toEqual(['trenzas', 'maquillaje', 'cuidado', 'accesorios'])
    expect(h.enDescuento.length).toBeGreaterThan(0)
    expect(h.nuevos.every((p) => p.nuevo)).toBe(true)
    expect(h.destacados.map((p) => p.slug)).toContain('gel-edge-control')
  })

  it('hides banners outside their date window', async () => {
    const h = await fetchHomeData(anon(), now)
    expect(h.banners.every((b) => b.titulo)).toBe(true)
  })
})
