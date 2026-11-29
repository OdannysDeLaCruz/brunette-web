'use server'

import { updateTag } from 'next/cache'
import { requireAdmin } from '@/lib/admin/auth'
import { validateSettings, type StoreSettingsInput } from '@/lib/admin/settings'

export async function saveSettings(input: StoreSettingsInput): Promise<{ ok: boolean; errors?: Record<string, string> }> {
  const { supabase } = await requireAdmin()
  const v = validateSettings(input)
  if (!v.ok) return { ok: false, errors: v.errors }
  const { familias, ...settings } = v.data
  const { error } = await supabase.from('store_settings').update(settings).eq('id', 1)
  if (error) return { ok: false, errors: { form: 'No se pudo guardar.' } }

  const { data: current } = await supabase.from('color_families').select('id, nombre')
  const keep = new Set(familias)
  const toDelete = (current ?? []).filter((f) => !keep.has(f.nombre)).map((f) => f.id)
  if (toDelete.length) await supabase.from('color_families').delete().in('id', toDelete)
  await supabase.from('color_families').upsert(
    familias.map((nombre, orden) => ({ nombre, orden: orden + 1 })),
    { onConflict: 'nombre' },
  )

  updateTag('settings')
  updateTag('catalog')
  return { ok: true }
}
