import Papa from 'papaparse'
import type { SupabaseClient } from '@supabase/supabase-js'
import { bogotaDate } from '@/lib/domain/time'

export type RangePreset = 'hoy' | 'ayer' | 'semana' | 'mes' | 'mes_anterior' | 'personalizado'
export const RANGE_PRESETS: { value: RangePreset; label: string }[] = [
  { value: 'hoy', label: 'Hoy' },
  { value: 'ayer', label: 'Ayer' },
  { value: 'semana', label: 'Esta semana' },
  { value: 'mes', label: 'Este mes' },
  { value: 'mes_anterior', label: 'Mes anterior' },
  { value: 'personalizado', label: 'Personalizado' },
]
export type Canal = 'todo' | 'local' | 'online'
export type TipoFiltro = 'todos' | 'publico' | 'peinadora' | 'mayorista'
export type ReportFilter = { desde: string; hasta: string; canal: Canal; tipo: TipoFiltro }

export type ReportSummary = {
  ventas: number
  base: number
  ganancia: number
  margen: number
  n_ventas: number
  ticket_promedio: number
  descuentos: number
  perdidas: number
  gastos: number
  ganancia_neta: number
  anuladas: number
  anuladas_despues_cierre: number
  lineas_sin_costo: number
  por_medio: { efectivo: number; nequi: number; daviplata: number; desconocido: number; fuera_de_caja: number }
}
export type DailyRow = { fecha: string; ventas: number; base: number; ganancia: number; n_ventas: number }
export type TopRow = { variant_id: string; producto: string; color: string | null; unidad: 'unidad' | 'gramo'; cantidad: number; ingreso: number; ganancia: number }
export type ExportLine = {
  fecha: string
  canal: 'local' | 'online'
  numero: string
  producto: string
  color: string | null
  cantidad: number
  unidad: 'unidad' | 'gramo'
  precio_lista: number
  precio_unitario: number
  total: number
  costo: number | null
  ganancia: number | null
  medio_pago: string
  vendedora: string | null
}

// Las fechas se calculan a mediodía UTC para que sumar o restar días no cruce de fecha por la zona horaria.
const day = (iso: string) => new Date(`${iso}T12:00:00Z`)
const iso = (d: Date) => d.toISOString().slice(0, 10)
const addDays = (s: string, n: number) => iso(new Date(day(s).getTime() + n * 86400_000))

/** Rango de fechas (día de Bogotá) para cada opción del selector. La semana empieza el lunes. */
export function rangeFor(preset: Exclude<RangePreset, 'personalizado'>, now: Date): { desde: string; hasta: string } {
  const today = bogotaDate(now)
  switch (preset) {
    case 'hoy':
      return { desde: today, hasta: today }
    case 'ayer':
      return { desde: addDays(today, -1), hasta: addDays(today, -1) }
    case 'semana': {
      const dow = (day(today).getUTCDay() + 6) % 7 // lunes = 0
      return { desde: addDays(today, -dow), hasta: today }
    }
    case 'mes':
      return { desde: `${today.slice(0, 7)}-01`, hasta: today }
    case 'mes_anterior': {
      const firstThis = `${today.slice(0, 7)}-01`
      const lastPrev = addDays(firstThis, -1)
      return { desde: `${lastPrev.slice(0, 7)}-01`, hasta: lastPrev }
    }
  }
}

export function groupByMonth(rows: DailyRow[]): DailyRow[] {
  const out = new Map<string, DailyRow>()
  for (const r of rows) {
    const k = r.fecha.slice(0, 7)
    const acc = out.get(k) ?? { fecha: k, ventas: 0, base: 0, ganancia: 0, n_ventas: 0 }
    out.set(k, { fecha: k, ventas: acc.ventas + r.ventas, base: acc.base + r.base, ganancia: acc.ganancia + r.ganancia, n_ventas: acc.n_ventas + r.n_ventas })
  }
  return [...out.values()]
}

const BOM = '﻿'

export function toCsvDaily(rows: DailyRow[]): string {
  return BOM + Papa.unparse({ fields: ['fecha', 'ventas', 'base', 'ganancia', 'numero_ventas'], data: rows.map((r) => [r.fecha, r.ventas, r.base, r.ganancia, r.n_ventas]) })
}

export const LINES_HEADER = ['fecha', 'canal', 'numero', 'producto', 'color', 'cantidad', 'unidad', 'precio_lista', 'precio_cobrado', 'total', 'costo', 'ganancia', 'medio_pago', 'vendedora']

export function toCsvLines(rows: ExportLine[]): string {
  const v = (x: string | number | null) => (x === null ? '' : x)
  return (
    BOM +
    Papa.unparse({
      fields: LINES_HEADER,
      data: rows.map((r) => [r.fecha, r.canal, r.numero, r.producto, v(r.color), r.cantidad, r.unidad, Number(r.precio_lista), Number(r.precio_unitario), r.total, v(r.costo), v(r.ganancia), r.medio_pago, v(r.vendedora)]),
    })
  )
}

const args = (f: ReportFilter) => ({ p_desde: f.desde, p_hasta: f.hasta, p_canal: f.canal, p_tipo: f.tipo })

export async function fetchReport(client: SupabaseClient, f: ReportFilter) {
  const top = (p_por: 'cantidad' | 'ingreso' | 'ganancia') => client.rpc('report_top', { ...args(f), p_por, p_limit: 10 })
  const [s, d, tq, ti, tg] = await Promise.all([client.rpc('report_summary', args(f)), client.rpc('report_daily', args(f)), top('cantidad'), top('ingreso'), top('ganancia')])
  if (s.error) throw s.error
  return {
    summary: s.data as ReportSummary,
    daily: (d.data ?? []) as DailyRow[],
    top: { cantidad: (tq.data ?? []) as TopRow[], ingreso: (ti.data ?? []) as TopRow[], ganancia: (tg.data ?? []) as TopRow[] },
  }
}

/** El API devuelve como máximo 1.000 filas por llamada: se pide por páginas hasta traerlas todas. */
export async function fetchExportLines(client: SupabaseClient, f: ReportFilter): Promise<ExportLine[]> {
  const PAGE = 1000
  const out: ExportLine[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await client.rpc('report_export_lines', args(f)).range(from, from + PAGE - 1)
    if (error) throw error
    out.push(...((data ?? []) as ExportLine[]))
    if (!data || data.length < PAGE) return out
  }
}

/** Lee los filtros desde la URL (con valores por defecto seguros). */
export function parseReportFilter(sp: Record<string, string | string[] | undefined>, now: Date): ReportFilter & { preset: RangePreset } {
  const str = (k: string) => (typeof sp[k] === 'string' ? (sp[k] as string) : '')
  const preset = (RANGE_PRESETS.find((p) => p.value === str('r'))?.value ?? 'mes') as RangePreset
  const valid = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s)
  let range = preset === 'personalizado' ? { desde: str('desde'), hasta: str('hasta') } : rangeFor(preset, now)
  if (!valid(range.desde) || !valid(range.hasta)) range = rangeFor('mes', now)
  if (range.desde > range.hasta) range = { desde: range.hasta, hasta: range.desde }
  const canal = (['todo', 'local', 'online'] as const).find((c) => c === str('canal')) ?? 'todo'
  const tipo = (['todos', 'publico', 'peinadora', 'mayorista'] as const).find((t) => t === str('tipo')) ?? 'todos'
  return { preset, ...range, canal, tipo }
}
