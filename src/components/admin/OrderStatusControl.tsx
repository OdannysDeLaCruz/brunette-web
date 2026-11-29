'use client'

import { useState } from 'react'
import { Button } from './ui'

export type OrderStatus = 'nuevo' | 'confirmado' | 'entregado' | 'cancelado'
export type Shortage = { variant_id: string; nombre: string; pedido: number; stock: number }
export type StatusResult = { ok: boolean; error?: string; shortages: Shortage[] }

export function OrderStatusControl({ estado, change }: { estado: OrderStatus; change: (status: OrderStatus, force?: boolean) => Promise<StatusResult> }) {
  const [shortages, setShortages] = useState<Shortage[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run(status: OrderStatus, force = false) {
    if (status === 'cancelado' && !window.confirm('¿Cancelar este pedido? Si ya estaba confirmado, el stock se devuelve.')) return
    setBusy(true)
    setError(null)
    const r = await change(status, force)
    setBusy(false)
    if (r.ok) return setShortages([])
    if (r.error === 'shortage') return setShortages(r.shortages)
    setError('No se pudo cambiar el estado.')
  }

  if (estado === 'entregado' || estado === 'cancelado') return null

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {estado === 'nuevo' && (
          <Button type="button" disabled={busy} onClick={() => run('confirmado')}>
            Confirmar
          </Button>
        )}
        {estado === 'confirmado' && (
          <Button type="button" disabled={busy} onClick={() => run('entregado')}>
            Marcar entregado
          </Button>
        )}
        <Button type="button" variant="danger" disabled={busy} onClick={() => run('cancelado')}>
          Cancelar pedido
        </Button>
      </div>
      {shortages.length > 0 && (
        <div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm">
          {shortages.map((s) => (
            <p key={s.variant_id}>
              No alcanza el stock: {s.nombre} (pedido {s.pedido}, hay {s.stock})
            </p>
          ))}
          <Button type="button" variant="secondary" disabled={busy} onClick={() => run('confirmado', true)}>
            Confirmar igual
          </Button>
          <p className="text-xs text-amber-800">“Confirmar igual” descuenta lo que haya y deja el stock en 0.</p>
        </div>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  )
}
