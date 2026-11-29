/** Etiqueta corta del color para carrito y WhatsApp: código si existe (1B, 27), si no el nombre. */
export function variantLabel(v: { codigo_color: string | null; nombre_color: string | null; oculta?: boolean }): string | null {
  if (v.oculta) return null
  return v.codigo_color || v.nombre_color || null
}
