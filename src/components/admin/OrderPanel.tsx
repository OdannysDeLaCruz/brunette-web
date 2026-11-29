'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { changeOrderStatus, updateOrderShipping } from '@/app/admin/(protegido)/pedidos/actions'
import { OrderStatusControl, type OrderStatus } from './OrderStatusControl'
import { Button, Field, Input, Textarea, numOrNull } from './ui'

export function OrderPanel({ id, estado, valorEnvio, nota }: { id: string; estado: OrderStatus; valorEnvio: number | null; nota: string | null }) {
  const router = useRouter()
  const [envio, setEnvio] = useState(valorEnvio == null ? '' : String(valorEnvio))
  const [n, setN] = useState(nota ?? '')
  const [saved, setSaved] = useState(false)

  return (
    <div className="space-y-5">
      <OrderStatusControl
        estado={estado}
        change={async (status, force, medio) => {
          const r = await changeOrderStatus(id, status, force, medio)
          if (r.ok) router.refresh()
          return r
        }}
      />
      <form
        className="space-y-3"
        onSubmit={async (e) => {
          e.preventDefault()
          const r = await updateOrderShipping(id, { valor_envio: numOrNull(envio), nota_interna: n.trim() || null })
          setSaved(r.ok)
        }}
      >
        <Field label="Valor del domicilio / envío acordado (COP)">
          <Input type="number" min={0} value={envio} onChange={(e) => setEnvio(e.target.value)} />
        </Field>
        <Field label="Nota interna">
          <Textarea value={n} onChange={(e) => setN(e.target.value)} placeholder="Solo la ve el admin" />
        </Field>
        <div className="flex items-center gap-3">
          <Button variant="secondary">Guardar</Button>
          {saved && <span className="text-sm text-green-700">✓ Guardado</span>}
        </div>
      </form>
    </div>
  )
}
