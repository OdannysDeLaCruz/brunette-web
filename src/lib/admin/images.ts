'use client'

import { createBrowserSupabase } from '@/lib/supabase/client'

/** Reduce la foto a máx. 1600px y la convierte a WebP (calidad 0.82) antes de subirla. */
export async function compressImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('No se pudo procesar la imagen'))), 'image/webp', 0.82))
}

/** Sube al bucket público 'catalogo' y devuelve la URL pública. */
export async function uploadToCatalog(folder: string, file: File): Promise<string> {
  const blob = await compressImage(file)
  const supabase = createBrowserSupabase()
  const path = `${folder}/${crypto.randomUUID()}.webp`
  const { error } = await supabase.storage.from('catalogo').upload(path, blob, { contentType: 'image/webp', upsert: false })
  if (error) throw error
  return supabase.storage.from('catalogo').getPublicUrl(path).data.publicUrl
}
