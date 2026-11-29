import type { FreeDeliveryMode } from '@/lib/domain/delivery'
import { normalizeColombianMobile } from '@/lib/domain/phone'

export type StoreSettingsInput = {
  nombre_tienda: string
  whatsapp: string
  direccion: string
  horario: string
  maps_url: string
  instagram: string
  facebook: string
  tiktok: string
  razon_social: string
  nit: string
  msg_mayoristas: string
  politica_datos: string
  envio_gratis_modo: FreeDeliveryMode
  envio_gratis_desde: number | null
  /** % máximo de descuento que puede dar una vendedora en el POS (0–90) */
  tope_descuento_vendedor: number
  familias: string[]
}

/** Valida y normaliza. Devuelve los datos listos para guardar o los errores por campo. */
export function validateSettings(d: StoreSettingsInput): { ok: true; data: StoreSettingsInput } | { ok: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {}
  const whatsapp = normalizeColombianMobile(d.whatsapp)
  if (!whatsapp) errors.whatsapp = 'Escribe un celular colombiano de 10 dígitos.'
  if (!d.nombre_tienda.trim()) errors.nombre_tienda = 'Escribe el nombre de la tienda.'
  if (d.envio_gratis_modo === 'threshold' && !(d.envio_gratis_desde && d.envio_gratis_desde > 0)) {
    errors.envio_gratis_desde = 'Escribe desde qué monto el domicilio es gratis.'
  }
  const tope = d.tope_descuento_vendedor
  if (!Number.isInteger(tope) || tope < 0 || tope > 90) errors.tope_descuento_vendedor = 'El tope debe estar entre 0 y 90%.'
  for (const k of ['maps_url', 'instagram', 'facebook', 'tiktok'] as const) {
    if (d[k].trim() && !/^https?:\/\//.test(d[k].trim())) errors[k] = 'Debe ser un enlace que empiece por https://'
  }
  if (Object.keys(errors).length) return { ok: false, errors }
  return {
    ok: true,
    data: {
      ...d,
      whatsapp: whatsapp!,
      nombre_tienda: d.nombre_tienda.trim(),
      envio_gratis_desde: d.envio_gratis_modo === 'threshold' ? d.envio_gratis_desde : null,
      familias: [...new Set(d.familias.map((f) => f.trim()).filter(Boolean))],
    },
  }
}
