'use client'

import { useState } from 'react'
import { validateSettings, type StoreSettingsInput } from '@/lib/admin/settings'
import type { FreeDeliveryMode } from '@/lib/domain/delivery'
import { Button, Card, Field, Input, Textarea, numOrNull } from './ui'

const modes: { value: FreeDeliveryMode; label: string }[] = [
  { value: 'off', label: 'Apagado (siempre según distancia)' },
  { value: 'always', label: 'Siempre gratis (promo)' },
  { value: 'threshold', label: 'Gratis desde un monto' },
]

export function SettingsForm({ initial, save }: { initial: StoreSettingsInput; save: (d: StoreSettingsInput) => Promise<{ ok: boolean; errors?: Record<string, string> }> }) {
  const [d, setD] = useState(initial)
  const [familias, setFamilias] = useState(initial.familias.join(', '))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [state, setState] = useState<'idle' | 'saving' | 'saved'>('idle')
  const set = (patch: Partial<StoreSettingsInput>) => {
    setState('idle')
    setD((x) => ({ ...x, ...patch }))
  }
  const text = (k: keyof StoreSettingsInput) => ({
    value: String(d[k] ?? ''),
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set({ [k]: e.target.value } as Partial<StoreSettingsInput>),
  })

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    const v = validateSettings({ ...d, familias: familias.split(',') })
    if (!v.ok) return setErrors(v.errors)
    setErrors({})
    setState('saving')
    const r = await save(v.data)
    if (!r.ok) {
      setErrors(r.errors ?? { form: 'No se pudo guardar.' })
      return setState('idle')
    }
    setState('saved')
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <Card title="Tienda">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nombre de la tienda" error={errors.nombre_tienda}>
            <Input {...text('nombre_tienda')} />
          </Field>
          <Field label="WhatsApp de la tienda" error={errors.whatsapp} hint="Aquí llegan los pedidos">
            <Input {...text('whatsapp')} inputMode="tel" aria-label="WhatsApp de la tienda" />
          </Field>
          <Field label="Dirección">
            <Input {...text('direccion')} />
          </Field>
          <Field label="Horario">
            <Input {...text('horario')} />
          </Field>
          <Field label="Enlace de Google Maps" error={errors.maps_url}>
            <Input {...text('maps_url')} />
          </Field>
          <Field label="Instagram" error={errors.instagram}>
            <Input {...text('instagram')} />
          </Field>
          <Field label="Facebook" error={errors.facebook}>
            <Input {...text('facebook')} />
          </Field>
          <Field label="TikTok" error={errors.tiktok}>
            <Input {...text('tiktok')} />
          </Field>
          <Field label="Razón social">
            <Input {...text('razon_social')} />
          </Field>
          <Field label="NIT">
            <Input {...text('nit')} />
          </Field>
        </div>
      </Card>

      <Card title="Domicilio gratis (solo Valledupar)">
        <div role="radiogroup" aria-label="Domicilio gratis" className="space-y-2 text-sm">
          {modes.map((m) => (
            <label key={m.value} className="flex items-center gap-2">
              <input type="radio" name="modo" checked={d.envio_gratis_modo === m.value} onChange={() => set({ envio_gratis_modo: m.value })} aria-label={m.label} />
              {m.label}
            </label>
          ))}
        </div>
        {d.envio_gratis_modo === 'threshold' && (
          <div className="mt-4 max-w-xs">
            <Field label="Gratis desde (COP)" error={errors.envio_gratis_desde}>
              <Input
                aria-label="Gratis desde (COP)"
                type="number"
                min={1}
                value={d.envio_gratis_desde ?? ''}
                onChange={(e) => set({ envio_gratis_desde: numOrNull(e.target.value) })}
              />
            </Field>
          </div>
        )}
      </Card>

      <Card title="Ventas en el local (POS)">
        <Field label="Tope de descuento para vendedoras (%)" error={errors.tope_descuento_vendedor} hint="Las vendedoras no pueden rebajar más que esto sobre el precio de lista. La administradora no tiene tope.">
          <Input
            type="number"
            min={0}
            aria-label="Tope de descuento para vendedoras (%)"
            value={Number.isNaN(d.tope_descuento_vendedor) ? '' : d.tope_descuento_vendedor}
            onChange={(e) => set({ tope_descuento_vendedor: e.target.value === '' ? NaN : Number(e.target.value) })}
            className="max-w-32"
          />
        </Field>
      </Card>

      <Card title="Textos">
        <div className="space-y-4">
          <Field label="Mensaje de “¿Eres peinadora o quieres vender por mayor?”" hint="Se envía por WhatsApp al tocar el botón">
            <Textarea {...text('msg_mayoristas')} />
          </Field>
          <Field label="Familias de color (separadas por coma)" hint="Se usan en el filtro “color” de la tienda">
            <Input value={familias} onChange={(e) => setFamilias(e.target.value)} />
          </Field>
          <Field label="Política de tratamiento de datos" hint="Si la dejas vacía se muestra un borrador. Separa párrafos con una línea en blanco.">
            <Textarea {...text('politica_datos')} className="min-h-48" />
          </Field>
        </div>
      </Card>

      <div className="sticky bottom-0 flex items-center gap-3 border-t border-black/10 bg-neutral-50/95 py-3">
        <Button disabled={state === 'saving'}>Guardar ajustes</Button>
        {state === 'saved' && <span className="text-sm text-green-700">✓ Guardado</span>}
        {errors.form && <span className="text-sm text-red-600">{errors.form}</span>}
      </div>
    </form>
  )
}
