import { cacheLife, cacheTag } from 'next/cache'
import { catalogCacheLife } from '@/lib/domain/time'
import { createPublicSupabase } from '@/lib/supabase/public'
import { fetchHomeData, fetchProductDetail, fetchProducts } from './fetch'
import type { CatalogFilter, Category, HomeData, ProductSummary } from './types'

/** Lecturas públicas cacheadas. El admin invalida con updateTag('catalog'). */
export async function getHomeData(): Promise<HomeData> {
  'use cache'
  cacheTag('catalog')
  cacheLife(catalogCacheLife(new Date()))
  return fetchHomeData(createPublicSupabase(), new Date())
}

export async function getCategories(): Promise<Category[]> {
  'use cache'
  cacheTag('catalog')
  cacheLife(catalogCacheLife(new Date()))
  const { data } = await createPublicSupabase().from('categories').select('id, nombre, slug, imagen_url').eq('activa', true).order('orden')
  return data ?? []
}

export async function listProducts(filter: CatalogFilter): Promise<ProductSummary[]> {
  'use cache'
  cacheTag('catalog')
  cacheLife(catalogCacheLife(new Date()))
  return fetchProducts(createPublicSupabase(), filter, new Date())
}

export async function getProductBySlug(slug: string) {
  'use cache'
  cacheTag('catalog')
  cacheLife(catalogCacheLife(new Date()))
  return fetchProductDetail(createPublicSupabase(), slug, new Date())
}

export async function getAllProductSlugs(): Promise<{ slug: string; updated_at: string }[]> {
  'use cache'
  cacheTag('catalog')
  cacheLife(catalogCacheLife(new Date()))
  const { data } = await createPublicSupabase().from('products').select('slug, updated_at').eq('activo', true)
  return data ?? []
}
