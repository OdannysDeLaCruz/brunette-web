'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { adjustStock, revalue } from '@/app/admin/(protegido)/inventario/actions'
import { Button, Field, Input, Select } from './ui'

const MOTIVOS = ['daño', 'pérdida', 'conteo físico', 'otro']

/** Ajuste de stock (±, con motivo) o corrección del costo promedio de una variante. */
export function AdjustDialog({ variantId, label, unidad, costo }: { variantId: string; label: string; unidad: 'unidad' | 'gramo'; costo: number | null }) {
  const router = useRouter()
  const [open, setOpen] = useState<null | 'stock' | 'costo'>(null)
  const [cantidad, setCantidad] = useState('')
  const [motivo, setMotivo] = useState(MOTIVOS[0])
  const [otro, setOtro] = useState('')
  const [nuevoCosto, setNuevoCosto] = useState(costo === null ? '' : String(costo))
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()

  const close = () => {
    setOpen(null)
    setError(null)
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const reason = motivo === 'otro' ? otro.trim() : motivo
    if (!reason) return setError('Escribe el motivo.')
    start(async () => {
      let r: { ok: boolean; error?: string }
      if (open === 'stock') {
        const n = Number(cantidad)
        if (!Number.isInteger(n) || n === 0) return setError('Escribe una cantidad distinta de 0 (negativa para restar).')
        r = await adjustStock(variantId, n, reason)
      } else {
        const c = Number(nuevoCosto.replace(',', '.'))
        if (!Number.isFinite(c) || c < 0) return setError('Escribe un costo válido.')
        r = await revalue(variantId, c, reason)
      }
      if (!r.ok) return setError(r.error ?? 'No se pudo guardar.')
      close()
      setCantidad('')
      router.refresh()
    })
  }

  return (
    <>
      <div className="flex gap-1">
        <Button variant="secondary" className="h-8 px-2 text-xs" onClick={() => setOpen('stock')}>
          Ajustar
        </Button>
        <Button variant="secondary" className="h-8 px-2 text-xs" onClick={() => setOpen('costo')}>
          Costo
        </Button>
      </div>
      {open && (
        <div role="dialog" aria-modal className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={close}>
          <form onSubmit={submit} onClick={(e) => e.stopPropagation()} className="w-full max-w-sm space-y-3 rounded-xl bg-white p-5">
            <h2 className="font-semibold">{open === 'stock' ? 'Ajustar stock' : 'Corregir costo promedio'}</h2>
            <p className="text-sm text-neutral-500">{label}</p>
            {open === 'stock' ? (
              <Field label={unidad === 'gramo' ? 'Gramos (+ suma, − resta)' : 'Cantidad (+ suma, − resta)'}>
                <Input inputMode="numeric" autoFocus value={cantidad} onChange={(e) => setCantidad(e.target.value)} placeholder="-2" />
              </Field>
            ) : (
              <Field label={unidad === 'gramo' ? 'Costo por gramo' : 'Costo unitario'} hint="Reemplaza el costo promedio. No cambia ventas pasadas.">
                <Input inputMode="decimal" autoFocus value={nuevoCosto} onChange={(e) => setNuevoCosto(e.target.value)} />
              </Field>
            )}
            <Field label="Motivo">
              <Select value={motivo} onChange={(e) => setMotivo(e.target.value)}>
                {(open === 'costo' ? ['costo real de compra', 'corrección', 'otro'] : MOTIVOS).map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </Select>
            </Field>
            {motivo === 'otro' && <Input value={otro} onChange={(e) => setOtro(e.target.value)} placeholder="Escribe el motivo" />}
            {error && <p className="text-sm font-medium text-red-600">{error}</p>}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={close}>
                Cancelar
              </Button>
              <Button disabled={pending}>Guardar</Button>
            </div>
          </form>
        </div>
      )}
    </>
  )
}
