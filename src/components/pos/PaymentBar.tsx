'use client'

import { formatCOP } from '@/lib/domain/money'
import { PAYMENT_METHODS, type PaymentMethod } from '@/lib/pos/cash'

/** Medio de pago (3 botones grandes), recibido y vuelta para efectivo, y el botón Cobrar. */
export function PaymentBar({
  total,
  medio,
  recibido,
  setMedio,
  setRecibido,
  disabled,
  busy,
  onCharge,
}: {
  total: number
  medio: PaymentMethod
  recibido: number | null
  setMedio: (m: PaymentMethod) => void
  setRecibido: (n: number | null) => void
  disabled: boolean
  busy: boolean
  onCharge: () => void
}) {
  const vuelta = medio === 'efectivo' && recibido != null && recibido >= total ? recibido - total : null
  return (
    <section className="space-y-3 rounded-3xl bg-suave p-3">
      <div role="radiogroup" aria-label="Medio de pago" className="grid grid-cols-3 gap-2">
        {PAYMENT_METHODS.map((m) => (
          <button
            key={m.value}
            type="button"
            role="radio"
            aria-checked={medio === m.value}
            onClick={() => setMedio(m.value)}
            className={`h-12 rounded-2xl text-sm font-bold ${medio === m.value ? 'bg-tinta text-white' : 'bg-white'}`}
          >
            {m.label}
          </button>
        ))}
      </div>
      {medio === 'efectivo' && (
        <div className="flex items-center gap-3">
          <label className="flex-1 text-sm">
            <span className="sr-only">Recibido</span>
            <input
              inputMode="numeric"
              aria-label="Recibido"
              placeholder="Recibido (opcional)"
              value={recibido ?? ''}
              onChange={(e) => {
                const n = Number(e.target.value.replace(/[$.\s]/g, ''))
                setRecibido(e.target.value.trim() === '' || !Number.isFinite(n) ? null : n)
              }}
              className="h-11 w-full rounded-xl border border-black/15 bg-white px-3"
            />
          </label>
          {vuelta !== null && <p className="text-base font-black">Vuelta {formatCOP(vuelta)}</p>}
        </div>
      )}
      <button
        type="button"
        disabled={disabled || busy}
        onClick={onCharge}
        className="h-14 w-full rounded-2xl bg-fucsia text-lg font-black text-white disabled:opacity-40"
      >
        {busy ? 'Cobrando…' : `Cobrar ${formatCOP(total)}`}
      </button>
    </section>
  )
}
