'use client'

import Link from 'next/link'
import { useRef, useState } from 'react'
import { WhatsAppIcon } from '@/components/ui/icons'
import { cartSubtotal, useCart } from '@/lib/cart/store'
import { freeDeliveryStatus, totalLabel, type DeliveryType, type FreeDeliveryMode } from '@/lib/domain/delivery'
import { formatCOP } from '@/lib/domain/money'
import type { CreateOrderInput, CreateOrderResult } from '@/lib/orders/types'
import { DeliveryOptions } from './DeliveryOptions'

export type CheckoutStore = {
  direccion: string
  horario: string
  maps_url: string
  envio_gratis_modo: FreeDeliveryMode
  envio_gratis_desde: number | null
}

type Success = Extract<CreateOrderResult, { ok: true }>

const input = 'h-12 w-full rounded-pop border-2 border-tinta bg-white px-3.5 text-[15px] outline-none focus:border-fucsia aria-[invalid=true]:border-fucsia'

function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-bold">
        {label}
      </label>
      {children}
      {error && <p className="mt-1 text-xs font-semibold text-fucsia">{error}</p>}
    </div>
  )
}

const newKey = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`).replace(/-/g, '')

export function CheckoutForm({
  store,
  submit,
  onSuccess,
  onNotice,
}: {
  store: CheckoutStore
  submit: (input: CreateOrderInput) => Promise<CreateOrderResult>
  onSuccess: (r: Success) => void
  onNotice?: (msg: string) => void
}) {
  const lines = useCart((s) => s.lines)
  const clear = useCart((s) => s.clear)
  const applyServerCorrections = useCart((s) => s.applyServerCorrections)
  const subtotal = cartSubtotal(lines)

  const [delivery, setDelivery] = useState<DeliveryType | null>(null)
  const [f, setF] = useState({ nombre: '', celular: '', direccion: '', barrio: '', municipio: '', notas: '' })
  const [consent, setConsent] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [notice, setNotice] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const sendingRef = useRef(false)
  // misma clave mientras no haya respuesta definitiva: si se pierde la conexión, el reintento no duplica el pedido
  const keyRef = useRef<string | null>(null)

  const free = freeDeliveryStatus({ mode: store.envio_gratis_modo, threshold: store.envio_gratis_desde }, subtotal).applies
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((x) => ({ ...x, [k]: e.target.value }))
  const canSend = !!delivery && consent && lines.length > 0 && !sending

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!canSend || sendingRef.current) return
    sendingRef.current = true
    setSending(true)
    setNotice(null)
    setErrors({})
    keyRef.current ??= newKey()
    try {
      const r = await submit({
        lines: lines.map((l) => ({ variantId: l.variantId, qty: l.qty, expectedUnitPrice: l.unitPrice, expectedBackorder: l.backorderDays != null })),
        deliveryType: delivery!,
        nombre: f.nombre,
        celular: f.celular,
        direccion: f.direccion,
        barrio: f.barrio,
        municipio: f.municipio,
        notas: f.notas,
        aceptaDatos: consent,
        idempotencyKey: keyRef.current,
      })
      // respuesta definitiva del servidor: el próximo intento es un pedido nuevo
      keyRef.current = null
      if (r.ok) {
        clear()
        onSuccess(r)
        return
      }
      if (r.problems?.length) {
        const removed = r.problems.some((p) => p.kind === 'not_found' || p.kind === 'inactive' || p.kind === 'sold_out')
        const msg = removed
          ? 'Algunos productos de tu carrito ya no están disponibles y los quitamos. Revisa antes de pedir.'
          : 'Actualizamos tu carrito: algunos productos cambiaron de precio o de disponibilidad. Revísalo antes de pedir.'
        applyServerCorrections(r.problems)
        setNotice(msg)
        // el carrito puede quedar vacío y desmontar este formulario: el padre muestra el aviso
        onNotice?.(msg)
      } else if (r.fieldErrors) {
        setErrors(r.fieldErrors)
      } else {
        setNotice(r.error ?? 'No pudimos enviar tu pedido. Intenta de nuevo.')
      }
    } catch {
      setNotice('No pudimos enviar tu pedido. Revisa tu conexión e intenta de nuevo.')
    } finally {
      sendingRef.current = false
      setSending(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      <section className="space-y-2.5">
        <h2 className="font-display text-xl font-extrabold tracking-tight">¿Cómo lo recibes?</h2>
        <DeliveryOptions value={delivery} onChange={setDelivery} freeDelivery={free} />

        {delivery === 'domicilio' && (
          <p className="rounded-pop bg-white p-3 text-sm">
            {free ? '¡Tu domicilio es gratis!' : 'El domicilio se cobra aparte según la distancia. Te confirmamos el valor por WhatsApp.'}
          </p>
        )}
        {delivery === 'corregimiento' && (
          <p className="rounded-pop bg-white p-3 text-sm">El envío se cotiza con la transportadora. Te enviamos el valor por WhatsApp antes de confirmar tu pedido.</p>
        )}
        {delivery === 'recogida' && (
          <div className="space-y-1 rounded-pop bg-white p-3 text-sm">
            {store.direccion && <p className="font-bold">{store.direccion}</p>}
            {store.horario && <p>{store.horario}</p>}
            {store.maps_url && (
              <a href={store.maps_url} target="_blank" rel="noopener noreferrer" className="inline-block pt-1 font-bold text-fucsia">
                Cómo llegar
              </a>
            )}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-extrabold tracking-tight">Tus datos</h2>
        <Field id="nombre" label="Nombre" error={errors.nombre}>
          <input id="nombre" className={input} value={f.nombre} onChange={set('nombre')} autoComplete="name" aria-invalid={!!errors.nombre} />
        </Field>
        <Field id="celular" label="Celular" error={errors.celular}>
          <input id="celular" className={input} value={f.celular} onChange={set('celular')} inputMode="tel" autoComplete="tel" placeholder="300 123 4567" aria-invalid={!!errors.celular} />
        </Field>
        {delivery === 'corregimiento' && (
          <Field id="municipio" label="Municipio o corregimiento" error={errors.municipio}>
            <input id="municipio" className={input} value={f.municipio} onChange={set('municipio')} aria-invalid={!!errors.municipio} />
          </Field>
        )}
        {(delivery === 'domicilio' || delivery === 'corregimiento') && (
          <Field id="direccion" label="Dirección" error={errors.direccion}>
            <input id="direccion" className={input} value={f.direccion} onChange={set('direccion')} autoComplete="street-address" aria-invalid={!!errors.direccion} />
          </Field>
        )}
        {delivery === 'domicilio' && (
          <Field id="barrio" label="Barrio">
            <input id="barrio" className={input} value={f.barrio} onChange={set('barrio')} />
          </Field>
        )}
        <Field id="notas" label="Notas (opcional)">
          <textarea id="notas" className={`${input} h-20 py-2.5`} value={f.notas} onChange={set('notas')} placeholder="Ej: casa esquinera, llamar al llegar" />
        </Field>
      </section>

      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-fucsia" />
        <span>
          Autorizo el tratamiento de mis datos para gestionar mi pedido, según la{' '}
          <Link href="/politica-de-datos" target="_blank" className="font-bold underline underline-offset-2">
            política de datos
          </Link>
          .
        </span>
      </label>
      {errors.aceptaDatos && <p className="-mt-3 text-xs font-semibold text-fucsia">{errors.aceptaDatos}</p>}

      {notice && (
        <p role="alert" className="rounded-pop border-2 border-fucsia bg-rosa p-3 text-sm font-semibold">
          {notice}
        </p>
      )}

      <div className="sticky bottom-3 space-y-2 rounded-[20px] bg-tinta p-3 text-white shadow-[0_10px_30px_rgba(29,15,43,.35)]">
        <p className="text-center font-display text-lg font-extrabold">{delivery ? totalLabel(delivery, subtotal, free) : `Subtotal ${formatCOP(subtotal)}`}</p>
        <button
          type="submit"
          disabled={!canSend}
          className="flex h-13 w-full items-center justify-center gap-2 rounded-[14px] bg-amarillo font-display text-base font-extrabold text-tinta transition active:scale-[.98] disabled:opacity-40"
        >
          <WhatsAppIcon /> {sending ? 'Enviando…' : 'Pedir por WhatsApp'}
        </button>
      </div>
    </form>
  )
}
