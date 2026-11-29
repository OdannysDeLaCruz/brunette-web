'use client'

import { useState } from 'react'
import { PAYMENT_METHODS, type PaymentMethod } from '@/lib/pos/cash'
import { Button } from './ui'

export type OrderStatus = 'nuevo' | 'confirmado' | 'entregado' | 'cancelado'
export type Shortage = { variant_id: string; nombre: string; pedido: number; stock: number }
export type StatusResult = { ok: boolean; error?: string; shortages: Shortage[] }

export function OrderStatusControl({
  estado,
  change,
}: {
  estado: OrderStatus
  change: (status: OrderStatus, force?: boolean, medio?: PaymentMethod) => Promise<StatusResult>
}) {
  const [shortages, setShortages] = useState<Shortage[]>([])
  const [onDelivery, setOnDelivery] = useState(false)
  const [askPayment, setAskPayment] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run(status: OrderStatus, force = false, medio?: PaymentMethod) {
    if (status === 'cancelado' && !window.confirm('¿Cancelar este pedido? Si ya estaba confirmado, el stock se devuelve.')) return
    setBusy(true)
    setError(null)
    const r = medio ? await change(status, force, medio) : await change(status, force)
    setBusy(false)
    setAskPayment(false)
    if (r.ok) return setShortages([])
    if (r.error === 'shortage' || r.error === 'shortage_on_delivery') {
      setOnDelivery(r.error === 'shortage_on_delivery')
      return setShortages(r.shortages)
    }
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
          <Button type="button" disabled={busy} onClick={() => setAskPayment(true)}>
            Marcar entregado
          </Button>
        )}
        <Button type="button" variant="danger" disabled={busy} onClick={() => run('cancelado')}>
          Cancelar pedido
        </Button>
      </div>
      {askPayment && (
        <div className="space-y-2 rounded-lg border border-black/10 bg-neutral-50 p-3 text-sm">
          <p className="font-semibold">¿Cómo pagó?</p>
          <div className="flex flex-wrap gap-2">
            {PAYMENT_METHODS.map((m) => (
              <Button key={m.value} type="button" variant="secondary" disabled={busy} onClick={() => run('entregado', false, m.value)}>
                {m.label}
              </Button>
            ))}
          </div>
          <p className="text-xs text-neutral-500">El domicilio lo cobra el domiciliario: no entra en la venta.</p>
        </div>
      )}
      {shortages.length > 0 && (
        <div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm">
          {shortages.map((s) =>
            onDelivery ? (
              <p key={s.variant_id}>Falta stock de {s.nombre}: registra la entrada de mercancía o un ajuste</p>
            ) : (
              <p key={s.variant_id}>
                No alcanza el stock: {s.nombre} (pedido {s.pedido}, hay {s.stock})
              </p>
            ),
          )}
          {!onDelivery && (
            <>
              <Button type="button" variant="secondary" disabled={busy} onClick={() => run('confirmado', true)}>
                Confirmar igual
              </Button>
              <p className="text-xs text-amber-800">“Confirmar igual” descuenta lo que haya; lo que falta sale al entregar, cuando registres la mercancía.</p>
            </>
          )}
        </div>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  )
}
