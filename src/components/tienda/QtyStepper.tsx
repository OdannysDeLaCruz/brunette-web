'use client'

export function QtyStepper({
  value,
  onChange,
  max,
  disabled = false,
  size = 'md',
}: {
  value: number
  onChange: (n: number) => void
  max: number | null
  disabled?: boolean
  size?: 'sm' | 'md'
}) {
  const atMax = max != null && value >= max
  const btn = size === 'sm' ? 'size-8 text-lg' : 'size-10 text-xl'
  return (
    <div className="inline-flex items-center gap-1 rounded-pop border-2 border-tinta bg-white p-0.5">
      <button
        type="button"
        aria-label="Restar uno"
        disabled={disabled || value <= 1}
        onClick={() => onChange(value - 1)}
        className={`${btn} grid place-items-center rounded-xl font-display font-extrabold disabled:opacity-30`}
      >
        −
      </button>
      <span aria-label="Cantidad" aria-live="polite" className="min-w-7 text-center font-display text-base font-extrabold">
        {value}
      </span>
      <button
        type="button"
        aria-label="Sumar uno"
        disabled={disabled || atMax}
        onClick={() => onChange(value + 1)}
        className={`${btn} grid place-items-center rounded-xl bg-tinta font-display font-extrabold text-white disabled:opacity-30`}
      >
        +
      </button>
    </div>
  )
}
