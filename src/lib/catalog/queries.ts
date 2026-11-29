import { cacheLife, cacheTag } from 'next/cache'
import { createPublicSupabase } from '@/lib/supabase/public'
import { fetchHomeData, fetchProducts } from './fetch'
import type { CatalogFilter, HomeData, ProductSummary } from './types'

/** Lecturas públicas cacheadas. El admin invalida con updateTag('catalog'). */
export async function getHomeData(): Promise<HomeData> {
  'use cache'
  cacheTag('catalog')
  cacheLife('hours')
  return fetchHomeData(createPublicSupabase(), new Date())
}

export async function listProducts(filter: CatalogFilter): Promise<ProductSummary[]> {
  'use cache'
  cacheTag('catalog')
  cacheLife('hours')
  return fetchProducts(createPublicSupabase(), filter, new Date())
}
