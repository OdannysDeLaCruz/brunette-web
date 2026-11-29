'use client'

import type { DeliveryType } from '@/lib/domain/delivery'

const options: { value: DeliveryType; title: string; hint: string }[] = [
  { value: 'domicilio', title: 'Domicilio en Valledupar', hint: 'Te lo llevamos' },
  { value: 'recogida', title: 'Recoger en tienda', hint: 'Sin costo' },
  { value: 'corregimiento', title: 'Envío a corregimiento o municipio', hint: 'Por transportadora' },
]

export function DeliveryOptions({ value, onChange, freeDelivery }: { value: DeliveryType | null; onChange: (v: DeliveryType) => void; freeDelivery: boolean }) {
  return (
    <div role="radiogroup" aria-label="Tipo de entrega" className="grid gap-2">
      {options.map((o) => {
        const on = value === o.value
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={`flex items-center gap-3 rounded-pop border border-black/[0.06] p-3 text-left transition ${on ? 'border-fucsia bg-lila' : 'bg-white'}`}
          >
            <span className={`grid size-5 shrink-0 place-items-center rounded-full border border-black/[0.06] ${on ? 'border-fucsia bg-fucsia' : 'border-black/20'}`}>
              {on && <span className="size-2 rounded-full bg-white" />}
            </span>
            <span>
              <span className="block font-display text-[15px] font-bold leading-tight">{o.title}</span>
              <span className="text-xs text-tinta/70">{o.value === 'domicilio' && freeDelivery ? '¡Gratis!' : o.hint}</span>
            </span>
          </button>
        )
      })}
    </div>
  )
}
