import Papa from 'papaparse'
import type { RowError } from './columns'

/** CSV de entradas de mercancía (compras al proveedor). */
export const ENTRY_COLUMNS = ['variante_id', 'producto', 'color_codigo', 'cantidad', 'costo_unitario'] as const

export type EntryCatalog = {
  products: { id: string; nombre: string; unidad: 'unidad' | 'gramo' }[]
  variants: { id: string; product_id: string; nombre_color: string | null; codigo_color: string | null }[]
}

export type EntryItem = { variantId: string; label: string; cantidad: number; costo_unitario: number }

/** Número en formato colombiano o simple: "2.400", "$ 2400", "40,5", "40.5". */
export function parseAmount(raw: string): number | null {
  let s = raw.replace(/[$\s]/g, '')
  if (s === '') return null
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.')
  else s = s.replace(/\.(?=\d{3}(\D|$))/g, '')
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

const norm = (s: string | null | undefined) => (s ?? '').trim().toLowerCase()

export function variantLabel(product: { nombre: string }, v: { codigo_color: string | null; nombre_color: string | null }) {
  const color = v.codigo_color ?? v.nombre_color
  return color ? `${product.nombre} · ${color}` : product.nombre
}

export function parseEntriesCsv(text: string, catalog: EntryCatalog): { items: EntryItem[]; errors: RowError[] } {
  const clean = text.replace(/^﻿/, '')
  const firstLine = clean.split(/\r?\n/, 1)[0] ?? ''
  const delimiter = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ';' : ','
  const parsed = Papa.parse<Record<string, string>>(clean, { header: true, delimiter, skipEmptyLines: 'greedy', transformHeader: (h) => h.trim().toLowerCase() })
  const productById = new Map(catalog.products.map((p) => [p.id, p]))
  const items: EntryItem[] = []
  const errors: RowError[] = []

  parsed.data.forEach((raw, i) => {
    const row = i + 2
    const get = (k: (typeof ENTRY_COLUMNS)[number]) => (raw[k] ?? '').trim()
    const fail = (message: string) => errors.push({ row, message })

    let variant: EntryCatalog['variants'][number] | undefined
    if (get('variante_id')) {
      variant = catalog.variants.find((v) => v.id === get('variante_id'))
      if (!variant) return fail(`No se encontró la variante ${get('variante_id')}.`)
    } else {
      const name = get('producto')
      if (!name) return fail('Falta el producto o el variante_id.')
      const product = catalog.products.find((p) => norm(p.nombre) === norm(name))
      if (!product) return fail(`No se encontró “${name}”.`)
      const options = catalog.variants.filter((v) => v.product_id === product.id)
      const code = norm(get('color_codigo'))
      if (code) {
        variant = options.find((v) => norm(v.codigo_color) === code || norm(v.nombre_color) === code)
        if (!variant) return fail(`“${name}” no tiene el color ${get('color_codigo')}.`)
      } else if (options.length === 1) variant = options[0]
      else return fail(`“${name}” tiene varios colores: escribe el color_codigo.`)
    }

    const cantidad = parseAmount(get('cantidad'))
    if (cantidad === null || !Number.isInteger(cantidad) || cantidad <= 0) return fail('La cantidad debe ser un número entero mayor que 0.')
    const costo = parseAmount(get('costo_unitario'))
    if (costo === null || costo < 0) return fail('El costo_unitario debe ser un número (0 o más).')

    const product = productById.get(variant.product_id)
    items.push({ variantId: variant.id, label: variantLabel(product ?? { nombre: '?' }, variant), cantidad, costo_unitario: costo })
  })
  return { items, errors }
}
