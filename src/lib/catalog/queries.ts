import { cacheLife, cacheTag } from 'next/cache'
import { createPublicSupabase } from '@/lib/supabase/public'
import { fetchHomeData, fetchProducts } from './fetch'
import type { CatalogFilter, Category, HomeData, ProductSummary } from './types'

/** Lecturas públicas cacheadas. El admin invalida con updateTag('catalog'). */
export async function getHomeData(): Promise<HomeData> {
  'use cache'
  cacheTag('catalog')
  cacheLife('hours')
  return fetchHomeData(createPublicSupabase(), new Date())
}

export async function getCategories(): Promise<Category[]> {
  'use cache'
  cacheTag('catalog')
  cacheLife('hours')
  const { data } = await createPublicSupabase().from('categories').select('id, nombre, slug, imagen_url').eq('activa', true).order('orden')
  return data ?? []
}

export async function listProducts(filter: CatalogFilter): Promise<ProductSummary[]> {
  'use cache'
  cacheTag('catalog')
  cacheLife('hours')
  return fetchProducts(createPublicSupabase(), filter, new Date())
}
