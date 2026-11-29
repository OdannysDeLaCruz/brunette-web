import { cacheLife, cacheTag } from 'next/cache'
import { createPublicSupabase } from '@/lib/supabase/public'
import type { Database } from '@/lib/supabase/types'

export type StoreSettings = Database['public']['Tables']['store_settings']['Row']

const fallback: StoreSettings = {
  id: 1,
  nombre_tienda: 'Tu Marca',
  whatsapp: '',
  direccion: '',
  horario: '',
  maps_url: '',
  instagram: '',
  facebook: '',
  tiktok: '',
  razon_social: '',
  nit: '',
  msg_mayoristas: '',
  politica_datos: '',
  envio_gratis_modo: 'off',
  envio_gratis_desde: null,
  tope_descuento_vendedor: 20,
}

export async function getStoreSettings(): Promise<StoreSettings> {
  'use cache'
  cacheTag('settings')
  cacheLife('max')
  const { data } = await createPublicSupabase().from('store_settings').select('*').eq('id', 1).maybeSingle()
  return data ?? fallback
}

export async function getColorFamilies(): Promise<string[]> {
  'use cache'
  cacheTag('settings')
  cacheLife('max')
  const { data } = await createPublicSupabase().from('color_families').select('nombre').order('orden')
  return (data ?? []).map((f) => f.nombre)
}
