import Papa from 'papaparse'
import type { CsvRow, RowError } from './columns'
import { parseAmount } from './entries'

const TRUE = new Set(['si', 'sí', 'yes', 'true', '1', 'x'])
const FALSE = new Set(['no', 'false', '0'])
export const NUMERIC_KEYS = ['peso_g', 'precio', 'descuento_pct', 'precio_color', 'stock', 'dias_entrega', 'minimo', 'salto', 'precio_peinadora', 'precio_mayorista'] as const
const UNITS: Record<string, 'unidad' | 'gramo'> = { unidad: 'unidad', unidades: 'unidad', und: 'unidad', u: 'unidad', gramo: 'gramo', gramos: 'gramo', g: 'gramo', gr: 'gramo' }
export const BOOL_KEYS = ['activo', 'nuevo', 'destacado'] as const

export function parseCsv(text: string): { rows: CsvRow[]; errors: RowError[] } {
  const clean = text.replace(/^﻿/, '')
  const firstLine = clean.split(/\r?\n/, 1)[0] ?? ''
  const delimiter = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ';' : ','
  const parsed = Papa.parse<Record<string, string>>(clean, {
    header: true,
    delimiter,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim().toLowerCase(),
  })

  const rows: CsvRow[] = []
  const errors: RowError[] = []

  parsed.data.forEach((raw, i) => {
    const row = i + 2
    const str = (k: string) => {
      const v = (raw[k] ?? '').trim()
      return v === '' ? null : v
    }
    let bad = false
    const num = (k: (typeof NUMERIC_KEYS)[number]) => {
      const v = str(k)
      if (v == null) return null
      const n = Number(v.replace(/[$\s]/g, '').replace(/\.(?=\d{3}(\D|$))/g, ''))
      if (!Number.isFinite(n) || !Number.isInteger(n) || n < 0) {
        errors.push({ row, message: `Columna ${k}: “${v}” no es un número.` })
        bad = true
        return null
      }
      return n
    }
    const bool = (k: (typeof BOOL_KEYS)[number]) => {
      const v = str(k)?.toLowerCase()
      if (v == null) return null
      if (TRUE.has(v)) return true
      if (FALSE.has(v)) return false
      errors.push({ row, message: `Columna ${k}: usa “si” o “no”.` })
      bad = true
      return null
    }

    const unidadRaw = str('unidad')?.toLowerCase() ?? null
    let unidad: 'unidad' | 'gramo' | null = null
    if (unidadRaw) {
      unidad = UNITS[unidadRaw] ?? null
      if (!unidad) {
        errors.push({ row, message: 'Columna unidad: usa “unidad” o “gramo”.' })
        bad = true
      }
    }
    const fields = parsed.meta.fields ?? []
    const optionalNum = (k: 'precio_peinadora' | 'precio_mayorista') => (fields.includes(k) ? num(k) : undefined)
    let costo: number | null = null
    const costoRaw = str('costo')
    if (costoRaw != null) {
      costo = parseAmount(costoRaw)
      if (costo === null || costo < 0) {
        errors.push({ row, message: `Columna costo: “${costoRaw}” no es un número.` })
        bad = true
        costo = null
      }
    }
    const producto = str('producto')
    const r: CsvRow = {
      row,
      producto_id: str('producto_id'),
      variante_id: str('variante_id'),
      producto: producto ?? '',
      categoria: str('categoria'),
      descripcion: str('descripcion'),
      peso_g: num('peso_g'),
      precio: num('precio'),
      descuento_pct: num('descuento_pct'),
      color_nombre: str('color_nombre'),
      color_codigo: str('color_codigo'),
      color_hex: str('color_hex'),
      familia_color: str('familia_color'),
      precio_color: num('precio_color'),
      stock: num('stock'),
      dias_entrega: num('dias_entrega'),
      activo: bool('activo'),
      nuevo: bool('nuevo'),
      destacado: bool('destacado'),
      imagenes: (str('imagenes') ?? '')
        .split('|')
        .map((u) => u.trim())
        .filter((u) => /^https?:\/\//.test(u)),
      unidad,
      minimo: num('minimo'),
      salto: num('salto'),
      costo,
      precio_peinadora: optionalNum('precio_peinadora'),
      precio_mayorista: optionalNum('precio_mayorista'),
    }
    if (!producto) {
      errors.push({ row, message: 'Falta el nombre del producto.' })
      bad = true
    }
    if (!bad) rows.push(r)
  })

  return { rows, errors }
}
