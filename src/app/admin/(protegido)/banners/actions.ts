'use server'

import { updateTag } from 'next/cache'
import { requireAdmin } from '@/lib/admin/auth'

export type BannerInput = {
  id?: string
  titulo: string
  subtitulo: string
  sticker: string | null
  enlace: string | null
  imagen_url: string | null
  activo: boolean
  desde: string | null
  hasta: string | null
}

export async function saveBanner(b: BannerInput): Promise<{ ok: boolean; id?: string; error?: string }> {
  const { supabase } = await requireAdmin()
  if (!b.titulo.trim() && !b.imagen_url) return { ok: false, error: 'Pon un título o una imagen.' }
  if (b.enlace && !/^(\/|https?:\/\/)/.test(b.enlace)) return { ok: false, error: 'El enlace debe empezar por / o https://' }
  const row = { ...b, titulo: b.titulo.trim(), sticker: b.sticker?.trim() || null, enlace: b.enlace?.trim() || null }
  if (b.id) {
    const { error } = await supabase.from('banners').update(row).eq('id', b.id)
    if (error) return { ok: false, error: 'No se pudo guardar.' }
    updateTag('catalog')
    return { ok: true, id: b.id }
  }
  const { count } = await supabase.from('banners').select('id', { count: 'exact', head: true })
  const { data, error } = await supabase
    .from('banners')
    .insert({ ...row, orden: (count ?? 0) + 1 })
    .select('id')
    .single()
  if (error || !data) return { ok: false, error: 'No se pudo crear.' }
  updateTag('catalog')
  return { ok: true, id: data.id }
}

export async function deleteBanner(id: string) {
  const { supabase } = await requireAdmin()
  await supabase.from('banners').delete().eq('id', id)
  updateTag('catalog')
}

export async function reorderBanners(ids: string[]) {
  const { supabase } = await requireAdmin()
  await Promise.all(ids.map((id, i) => supabase.from('banners').update({ orden: i + 1 }).eq('id', id)))
  updateTag('catalog')
}
