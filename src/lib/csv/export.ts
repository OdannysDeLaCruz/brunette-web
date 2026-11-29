import Papa from 'papaparse'
import { CSV_COLUMNS } from './columns'
import type { ExistingCatalog } from './plan-import'

const yn = (b: boolean) => (b ? 'si' : 'no')
const s = (v: string | number | null | undefined) => (v == null ? '' : String(v))

/** Una fila por variante. Las fotos generales de productos con colores no se exportan (se gestionan en el admin). */
export function exportCsv(c: ExistingCatalog): string {
  const products = new Map(c.products.map((p) => [p.id, p]))
  const rows = c.variants
    .filter((v) => products.has(v.product_id))
    .map((v) => {
      const p = products.get(v.product_id)!
      const imgs = c.images.filter((i) => i.product_id === p.id && (v.oculta ? i.variant_id == null : i.variant_id === v.id)).map((i) => i.url)
      return [
        p.id,
        v.id,
        p.nombre,
        s(p.categoryName),
        p.descripcion,
        s(p.peso_g),
        s(p.precio),
        s(p.descuento_pct),
        v.oculta ? '' : s(v.nombre_color),
        v.oculta ? '' : s(v.codigo_color),
        v.oculta ? '' : s(v.muestra_hex),
        v.oculta ? '' : s(v.familia_color),
        v.oculta ? '' : s(v.precio),
        s(v.stock),
        s(v.dias_entrega),
        yn(p.activo),
        yn(p.nuevo),
        yn(p.destacado),
        imgs.join('|'),
        p.unidad,
        s(p.minimo),
        s(p.salto),
        s(v.costo),
        s(p.precio_peinadora),
        s(p.precio_mayorista),
      ]
    })
  return Papa.unparse({ fields: [...CSV_COLUMNS], data: rows })
}
