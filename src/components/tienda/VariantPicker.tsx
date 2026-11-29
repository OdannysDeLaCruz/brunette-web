'use client'

import type { DetailVariant } from '@/lib/catalog/types'
import { getAvailability } from '@/lib/domain/availability'

export function VariantPicker({ variants, value, onChange }: { variants: DetailVariant[]; value: string; onChange: (id: string) => void }) {
  return (
    <div role="radiogroup" aria-label="Color" className="flex flex-wrap gap-2">
      {variants.map((v) => {
        const on = v.id === value
        const soldOut = getAvailability(v).kind === 'sold_out'
        const name = [v.label, v.colorName && v.colorName !== v.label ? v.colorName : null, soldOut ? 'agotado' : null].filter(Boolean).join(' ')
        return (
          <button
            key={v.id}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={name}
            onClick={() => onChange(v.id)}
            className={`flex items-center gap-1.5 rounded-pop border border-black/[0.06] py-1 pl-1 pr-2.5 font-display text-xs font-bold transition ${on ? 'border-fucsia bg-lila ring-1 ring-fucsia' : 'bg-white'} ${soldOut ? 'line-through opacity-50' : ''}`}
          >
            <span className="size-6 rounded-full ring-1 ring-black/10" style={{ background: v.swatchHex ?? '#ddd' }} />
            {v.label ?? v.colorName}
          </button>
        )
      })}
    </div>
  )
}
