'use client'

import { formatQty, type Unit } from '@/lib/domain/units'

export function QtyStepper({
  value,
  onChange,
  max,
  disabled = false,
  size = 'md',
  min = 1,
  step = 1,
  unit = 'unidad',
}: {
  value: number
  onChange: (n: number) => void
  max: number | null
  disabled?: boolean
  size?: 'sm' | 'md'
  min?: number
  step?: number
  unit?: Unit
}) {
  const atMax = max != null && value + step > max
  const btn = size === 'sm' ? 'size-8 text-lg' : 'size-10 text-xl'
  return (
    <div className="inline-flex items-center gap-1 rounded-xl bg-suave p-0.5">
      <button
        type="button"
        aria-label="Restar uno"
        disabled={disabled || value - step < min}
        onClick={() => onChange(value - step)}
        className={`${btn} grid place-items-center rounded-xl font-display font-bold disabled:opacity-30`}
      >
        −
      </button>
      <span aria-label="Cantidad" aria-live="polite" className="min-w-7 text-center font-display text-base font-bold">
        {formatQty(value, unit)}
      </span>
      <button
        type="button"
        aria-label="Sumar uno"
        disabled={disabled || atMax}
        onClick={() => onChange(value + step)}
        className={`${btn} grid place-items-center rounded-xl bg-white font-display font-bold text-fucsia shadow-pop-sm disabled:opacity-30`}
      >
        +
      </button>
    </div>
  )
}
