'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { createEntry, previewEntriesCsv } from '@/app/admin/(protegido)/inventario/actions'
import type { RowError } from '@/lib/csv/columns'
import { EntryForm, type EntryOption } from './EntryForm'
import { Card } from './ui'

/** Entrada de mercancía: a mano o cargando un CSV que precarga las líneas. */
export function EntryScreen({ options }: { options: EntryOption[] }) {
  const router = useRouter()
  const [lines, setLines] = useState<{ variantId: string; cantidad: number; costo_unitario: number }[] | null>(null)
  const [errors, setErrors] = useState<RowError[]>([])
  const [version, setVersion] = useState(0)

  async function onFile(f: File | undefined) {
    if (!f) return
    const r = await previewEntriesCsv(await f.text())
    setErrors(r.errors)
    setLines(r.items.map((i) => ({ variantId: i.variantId, cantidad: i.cantidad, costo_unitario: i.costo_unitario })))
    setVersion((v) => v + 1)
  }

  return (
    <div className="space-y-4">
      <Card title="Cargar desde CSV (opcional)">
        <p className="mb-3 text-sm text-neutral-600">
          Columnas: <code>variante_id, producto, color_codigo, cantidad, costo_unitario</code>. Las líneas se cargan abajo para que las revises antes de guardar.{' '}
          <a href="/admin/inventario/entrada/plantilla" download className="font-medium underline">
            Descargar plantilla
          </a>
        </p>
        <input type="file" accept=".csv,text/csv" onChange={(e) => onFile(e.target.files?.[0])} className="text-sm" />
        {errors.length > 0 && (
          <ul className="mt-3 space-y-1 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {errors.map((e, i) => (
              <li key={i}>
                Fila {e.row}: {e.message}
              </li>
            ))}
          </ul>
        )}
      </Card>
      <EntryForm
        key={version}
        options={options}
        initialLines={lines ?? undefined}
        save={async (p) => {
          const r = await createEntry(p)
          if (r.ok) {
            router.push('/admin/inventario?ok=entrada')
            router.refresh()
          }
          return r
        }}
      />
    </div>
  )
}
