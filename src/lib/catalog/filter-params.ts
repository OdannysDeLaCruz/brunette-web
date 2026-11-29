import type { CatalogFilter } from './types'

type SP = Record<string, string | string[] | undefined>
const ORDERS = ['relevancia', 'precio_asc', 'precio_desc', 'nuevos'] as const

export function parseFilter(sp: SP, base: CatalogFilter = {}): CatalogFilter {
  const one = (k: string) => (typeof sp[k] === 'string' ? (sp[k] as string).trim() : '')
  const f: CatalogFilter = { ...base }
  if (one('q')) f.q = one('q')
  if (one('familia')) f.familia = one('familia')
  if (one('hoy') === '1') f.disponibleHoy = true
  if (one('descuento') === '1') f.enDescuento = true
  const orden = one('orden') as CatalogFilter['orden']
  if (orden && (ORDERS as readonly string[]).includes(orden)) f.orden = orden
  return f
}
