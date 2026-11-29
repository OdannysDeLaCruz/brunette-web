'use server'

import { updateTag } from 'next/cache'
import { requireAdmin } from '@/lib/admin/auth'
import { saveCategoryCore, type CategoryFormData } from '@/lib/admin/products'

export async function saveCategory(d: CategoryFormData) {
  const { supabase } = await requireAdmin()
  const r = await saveCategoryCore(supabase, d)
  if (r.ok) updateTag('catalog')
  return r
}

export async function reorderCategories(ids: string[]) {
  const { supabase } = await requireAdmin()
  await Promise.all(ids.map((id, i) => supabase.from('categories').update({ orden: i + 1 }).eq('id', id)))
  updateTag('catalog')
}
