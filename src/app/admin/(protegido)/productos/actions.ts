'use server'

import { updateTag } from 'next/cache'
import { requireAdmin } from '@/lib/admin/auth'
import { quickUpdateVariantCore, saveProductCore, type ProductFormData, type SaveResult } from '@/lib/admin/products'

export async function saveProduct(data: ProductFormData): Promise<SaveResult> {
  const { supabase } = await requireAdmin()
  const r = await saveProductCore(supabase, data)
  if (r.ok) updateTag('catalog')
  return r
}

export async function quickUpdateVariant(variantId: string, patch: { stock?: number; precio?: number | null }) {
  const { supabase } = await requireAdmin()
  const r = await quickUpdateVariantCore(supabase, variantId, patch)
  if (r.ok) updateTag('catalog')
  return r
}

export async function addImage(productId: string, variantId: string | null, url: string) {
  const { supabase } = await requireAdmin()
  const { count } = await supabase.from('product_images').select('id', { count: 'exact', head: true }).eq('product_id', productId)
  const { data, error } = await supabase
    .from('product_images')
    .insert({ product_id: productId, variant_id: variantId, url, orden: count ?? 0 })
    .select('id, url, variant_id, orden')
    .single()
  if (!error) updateTag('catalog')
  return error ? null : data
}

export async function deleteImage(imageId: string) {
  const { supabase } = await requireAdmin()
  await supabase.from('product_images').delete().eq('id', imageId)
  updateTag('catalog')
}

export async function reorderImages(ids: string[]) {
  const { supabase } = await requireAdmin()
  await Promise.all(ids.map((id, orden) => supabase.from('product_images').update({ orden }).eq('id', id)))
  updateTag('catalog')
}
