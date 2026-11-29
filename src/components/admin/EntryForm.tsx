'use client'

import { useRef, useState } from 'react'
import { weightedAverageCost } from '@/lib/domain/costing'
import { formatUnitCost } from '@/lib/domain/money'
import { formatQty } from '@/lib/domain/units'
import { Button, Card, Field, Input, Select } from './ui'

export type EntryOption = { variantId: string; label: string; unidad: 'unidad' | 'gramo'; stock: number; costo: number | null }
export type EntryPayload = {
  proveedor: string
  fecha: string
  nota: string
  idempotency_key: string
  items: { variant_id: string; cantidad: number; costo_unitario: number }[]
}
type Line = { variantId: string; cantidad: string; costo: string }

const emptyLine = (): Line => ({ variantId: '', cantidad: '', costo: '' })
const toNum = (s: string) => (s.trim() === '' ? null : Number(s.replace(',', '.')))

export function EntryForm({
  options,
  save,
  initialLines,
}: {
  options: EntryOption[]
  save: (p: EntryPayload) => Promise<{ ok: boolean; error?: string }>
  initialLines?: { variantId: string; cantidad: number; costo_unitario: number }[]
}) {
  const [proveedor, setProveedor] = useState('')
  const [fecha, setFecha] = useState('')
  const [nota, setNota] = useState('')
  const [lines, setLines] = useState<Line[]>(
    initialLines?.length
      ? initialLines.map((l) => ({ variantId: l.variantId, cantidad: String(l.cantidad), costo: String(l.costo_unitario) }))
      : [emptyLine()],
  )
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const key = useRef<string | null>(null)
  const byId = new Map(options.map((o) => [o.variantId, o]))

  const set = (i: number, patch: Partial<Line>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)))

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    const filled = lines.filter((l) => l.variantId)
    const items = filled.map((l) => ({ variant_id: l.variantId, cantidad: toNum(l.cantidad), costo_unitario: toNum(l.costo) }))
    const bad = items.some(
      (i) => !i.cantidad || i.cantidad <= 0 || !Number.isInteger(i.cantidad) || i.costo_unitario === null || !Number.isFinite(i.costo_unitario) || i.costo_unitario < 0,
    )
    if (!items.length || bad) return setError('Completa cantidad y costo en cada línea.')
    setError(null)
    setBusy(true)
    key.current ??= crypto.randomUUID()
    const r = await save({ proveedor, fecha, nota, idempotency_key: key.current, items: items as EntryPayload['items'] })
    setBusy(false)
    if (!r.ok) setError(r.error ?? 'No se pudo guardar la entrada.')
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Card title="Datos de la compra">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Proveedor">
            <Input value={proveedor} onChange={(e) => setProveedor(e.target.value)} placeholder="Opcional" />
          </Field>
          <Field label="Fecha" hint="Vacío = hoy">
            <Input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
          </Field>
          <Field label="Nota">
            <Input value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Factura, observaciones…" />
          </Field>
        </div>
      </Card>
      <Card title="Productos">
        <div className="space-y-4">
          {lines.map((l, i) => {
            const o = byId.get(l.variantId)
            const gramo = o?.unidad === 'gramo'
            const qty = toNum(l.cantidad)
            const cost = toNum(l.costo)
            const nuevo = o && qty && qty > 0 && cost !== null && cost >= 0 ? weightedAverageCost(o.stock, o.costo, qty, cost) : null
            return (
              <div key={i} className="grid gap-3 rounded-lg border border-black/10 p-3 sm:grid-cols-[2fr_1fr_1fr_auto]">
                <Field label="Producto">
                  <Select value={l.variantId} onChange={(e) => set(i, { variantId: e.target.value })}>
                    <option value="">Elige producto y color…</option>
                    {options.map((op) => (
                      <option key={op.variantId} value={op.variantId}>
                        {op.label}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={gramo ? 'Gramos' : 'Cantidad'}>
                  <Input inputMode="numeric" value={l.cantidad} onChange={(e) => set(i, { cantidad: e.target.value })} />
                </Field>
                <Field label={gramo ? 'Costo por gramo' : 'Costo unitario'}>
                  <Input inputMode="decimal" value={l.costo} onChange={(e) => set(i, { costo: e.target.value })} />
                </Field>
                <div className="flex items-end">
                  {lines.length > 1 && (
                    <Button type="button" variant="secondary" onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))} aria-label="Quitar línea">
                      ✕
                    </Button>
                  )}
                </div>
                {o && (
                  <p className="flex flex-wrap gap-x-3 text-xs text-neutral-500 sm:col-span-4">
                    <span>{`Hoy: ${formatQty(o.stock, o.unidad)} a ${o.costo === null ? 'sin costo' : formatUnitCost(o.costo)}`}</span>
                    {nuevo !== null && <b className="text-neutral-900">{`Costo promedio nuevo: ${formatUnitCost(nuevo)}${gramo ? ' por gramo' : ''}`}</b>}
                  </p>
                )}
              </div>
            )
          })}
          <Button type="button" variant="secondary" onClick={() => setLines((ls) => [...ls, emptyLine()])}>
            + Agregar producto
          </Button>
        </div>
      </Card>
      {error && <p className="text-sm font-medium text-red-600">{error}</p>}
      <Button disabled={busy}>{busy ? 'Guardando…' : 'Guardar entrada'}</Button>
    </form>
  )
}
