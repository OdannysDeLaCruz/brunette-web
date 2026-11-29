'use client'

import { useState } from 'react'
import { applyImportAction, previewImport, type ImportPreview } from '@/app/admin/(protegido)/importar/actions'
import type { ApplyResult } from '@/lib/csv/apply'
import { formatUnitCost } from '@/lib/domain/money'
import { Button, Card } from './ui'

export function CsvImporter() {
  const [text, setText] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [preview, setPreview] = useState<ImportPreview | null>(null)
  const [result, setResult] = useState<ApplyResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onFile(f: File | undefined) {
    if (!f) return
    setBusy(true)
    setResult(null)
    setError(null)
    const t = await f.text()
    setText(t)
    setName(f.name)
    setPreview(await previewImport(t))
    setBusy(false)
  }

  async function apply() {
    if (!text) return
    setBusy(true)
    const r = await applyImportAction(text)
    setBusy(false)
    if (!r.ok) return setError(r.error)
    setResult(r.result)
    setPreview(null)
  }

  const nothing = preview && !preview.productCreates && !preview.variantCreates && !preview.productUpdates && !preview.variantUpdates && !preview.images && !preview.costChanges.length

  return (
    <Card title="Importar">
      <label className="inline-flex h-10 cursor-pointer items-center rounded-lg bg-neutral-900 px-4 text-sm font-semibold text-white">
        {busy ? 'Procesando…' : 'Elegir archivo CSV'}
        <input type="file" accept=".csv,text/csv" hidden disabled={busy} onChange={(e) => onFile(e.target.files?.[0])} />
      </label>
      {name && <span className="ml-3 text-sm text-neutral-500">{name}</span>}

      {preview && (
        <div className="mt-5 space-y-4 text-sm">
          <ul className="grid gap-2 sm:grid-cols-3">
            <li className="rounded-lg bg-neutral-50 p-3">Productos nuevos: <b>{preview.productCreates}</b></li>
            <li className="rounded-lg bg-neutral-50 p-3">Colores nuevos: <b>{preview.variantCreates}</b></li>
            <li className="rounded-lg bg-neutral-50 p-3">Productos a actualizar: <b>{preview.productUpdates}</b></li>
            <li className="rounded-lg bg-neutral-50 p-3">Colores a actualizar: <b>{preview.variantUpdates}</b></li>
            <li className="rounded-lg bg-neutral-50 p-3">Fotos a descargar: <b>{preview.images}</b></li>
            <li className="rounded-lg bg-neutral-50 p-3">Categorías nuevas: <b>{preview.newCategories.join(', ') || '—'}</b></li>
          </ul>
          {preview.stockChanges.length > 0 && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-3">
              <p className="font-semibold text-amber-900">El stock del archivo reemplazará el actual (queda como ajuste en el inventario). Revisa que esté al día (si exportaste hace rato, pudo haber ventas):</p>
              <ul className="mt-2 max-h-48 space-y-0.5 overflow-y-auto text-amber-900">
                {preview.stockChanges.map((s, i) => (
                  <li key={i}>
                    {s.label}: {s.from} → <b>{s.to}</b>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {preview.costChanges.length > 0 && (
            <div className="rounded-lg border border-sky-300 bg-sky-50 p-3">
              <p className="font-semibold text-sky-900">Costos que se reemplazan (revalorización; las ventas pasadas no cambian):</p>
              <ul className="mt-2 max-h-48 space-y-0.5 overflow-y-auto text-sky-900">
                {preview.costChanges.map((s, i) => (
                  <li key={i}>
                    {s.label}: {s.from === null ? 'sin costo' : formatUnitCost(s.from)} → <b>{formatUnitCost(s.to)}</b>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {preview.errors.length > 0 ? (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3">
              <p className="font-semibold text-red-700">Corrige estos errores y vuelve a subir el archivo:</p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-red-700">
                {preview.errors.slice(0, 50).map((e, i) => (
                  <li key={i}>
                    Fila {e.row}: {e.message}
                  </li>
                ))}
              </ul>
            </div>
          ) : nothing ? (
            <p className="text-neutral-500">El archivo no trae cambios.</p>
          ) : (
            <Button type="button" onClick={apply} disabled={busy}>
              {busy ? 'Aplicando…' : 'Aplicar cambios'}
            </Button>
          )}
        </div>
      )}

      {error && <p className="mt-4 text-sm font-medium text-red-600">{error}</p>}
      {result && (
        <div className="mt-5 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">
          <p className="font-semibold">✓ Importación lista</p>
          <p>
            {result.products} productos y {result.variants} colores creados · {result.updates} actualizaciones · {result.categories} categorías · {result.images} fotos
          </p>
          {result.warnings.length > 0 && (
            <ul className="mt-2 list-disc pl-5 text-amber-800">
              {result.warnings.slice(0, 20).map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Card>
  )
}
