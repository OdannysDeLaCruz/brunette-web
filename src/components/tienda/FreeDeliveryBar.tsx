'use client'

import { cartSubtotal, useCart } from '@/lib/cart/store'
import { freeDeliveryStatus, type FreeDeliveryMode } from '@/lib/domain/delivery'
import { formatCOP } from '@/lib/domain/money'
import { useHydrated } from '@/lib/use-hydrated'

export function FreeDeliveryBar({
  settings,
  className = '',
}: {
  settings: { mode: FreeDeliveryMode; threshold: number | null }
  className?: string
}) {
  const hydrated = useHydrated()
  const subtotal = useCart((s) => cartSubtotal(s.lines))
  if (settings.mode === 'off') return null

  if (settings.mode === 'always') {
    return (
      <div className={`rounded-xl bg-menta px-3 py-2 text-exito text-xs font-bold ${className}`}>
        <span aria-hidden>🛵 </span>
        <span>Domicilio gratis en Valledupar</span>
      </div>
    )
  }

  const s = freeDeliveryStatus(settings, hydrated ? subtotal : 0)
  if (!s.showBar) return null
  const pct = Math.round(s.progress * 100)
  return (
    <div className={`rounded-xl bg-lila px-3 py-2 text-fucsia ${className}`}>
      <p className="text-xs font-bold">{s.applies ? '¡Tu domicilio es gratis!' : `🛵 Te faltan ${formatCOP(s.remaining)} para domicilio gratis`}</p>
      <div
        role="progressbar"
        aria-label="Progreso hacia domicilio gratis"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/80"
      >
        <div className={`h-full rounded-full transition-all ${s.applies ? 'bg-exito' : 'bg-fucsia'}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}
