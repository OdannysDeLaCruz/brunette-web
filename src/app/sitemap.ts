import type { MetadataRoute } from 'next'
import { getAllProductSlugs, getCategories } from '@/lib/catalog/queries'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'
  const [products, categories] = await Promise.all([getAllProductSlugs(), getCategories()])
  return [
    { url: base, changeFrequency: 'daily', priority: 1 },
    ...categories.map((c) => ({ url: `${base}/categoria/${c.slug}`, changeFrequency: 'daily' as const, priority: 0.8 })),
    ...products.map((p) => ({ url: `${base}/producto/${p.slug}`, lastModified: new Date(p.updated_at), changeFrequency: 'weekly' as const, priority: 0.7 })),
  ]
}
