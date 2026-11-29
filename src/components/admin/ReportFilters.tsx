'use client'

import Form from 'next/form'
import { useState } from 'react'
import { RANGE_PRESETS, type RangePreset } from '@/lib/admin/reports'

export function ReportFilters({ preset, desde, hasta, canal, tipo }: { preset: RangePreset; desde: string; hasta: string; canal: string; tipo: string }) {
  const [r, setR] = useState(preset)
  const sel = 'h-10 rounded-lg border border-black/15 bg-white px-2 text-sm'
  return (
    <Form action="/admin/reportes" className="flex flex-wrap items-end gap-2">
      <select name="r" value={r} onChange={(e) => setR(e.target.value as RangePreset)} className={sel} aria-label="Rango">
        {RANGE_PRESETS.map((p) => (
          <option key={p.value} value={p.value}>
            {p.label}
          </option>
        ))}
      </select>
      {r === 'personalizado' && (
        <>
          <input type="date" name="desde" defaultValue={desde} className={sel} aria-label="Desde" />
          <input type="date" name="hasta" defaultValue={hasta} className={sel} aria-label="Hasta" />
        </>
      )}
      <select name="canal" defaultValue={canal} className={sel} aria-label="Canal">
        <option value="todo">Local y online</option>
        <option value="local">Solo local</option>
        <option value="online">Solo online</option>
      </select>
      <select name="tipo" defaultValue={tipo} className={sel} aria-label="Tipo de cliente">
        <option value="todos">Todos los clientes</option>
        <option value="publico">Público</option>
        <option value="peinadora">Peinadoras</option>
        <option value="mayorista">Mayoristas</option>
      </select>
      <button className="h-10 rounded-lg bg-neutral-900 px-4 text-sm font-semibold text-white">Ver</button>
    </Form>
  )
}
