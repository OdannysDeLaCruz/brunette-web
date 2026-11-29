'use client'

import { formatCOP } from '@/lib/domain/money'

export type TodaySale = { id: string; numero: string; hora: string; total: number; medio_pago: string; tipo_cliente: string; vendedora: string | null }

const hour = (iso: string) => new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', hour: 'numeric', minute: '2-digit' }).format(new Date(iso))
const MEDIO: Record<string, string> = { efectivo: 'Efectivo', nequi: 'Nequi', daviplata: 'Daviplata' }

/** Ventas de la caja abierta. Solo el admin anula (con motivo). */
export function TodaySales({ sales, rol, onVoid }: { sales: TodaySale[]; rol: 'admin' | 'vendedor'; onVoid: (id: string, motivo: string) => void }) {
  const total = sales.reduce((a, s) => a + s.total, 0)
  return (
    <section className="space-y-2">
      <div className="flex items-baseline justify-between">
        <h2 className="text-lg font-black">Ventas de hoy</h2>
        <span className="text-sm text-gris">
          {sales.length} · {formatCOP(total)}
        </span>
      </div>
      {sales.length === 0 ? (
        <p className="text-sm text-gris">Aún no hay ventas en esta caja.</p>
      ) : (
        <ul className="divide-y divide-black/5 rounded-2xl border border-black/10 bg-white">
          {sales.map((s) => (
            <li key={s.id} className="flex items-center gap-3 px-3 py-2.5 text-sm">
              <span className="font-bold">{s.numero}</span>
              <span className="text-gris">{hour(s.hora)}</span>
              <span className="truncate text-gris">
                {MEDIO[s.medio_pago] ?? s.medio_pago}
                {s.tipo_cliente !== 'publico' ? ` · ${s.tipo_cliente}` : ''}
                {s.vendedora ? ` · ${s.vendedora}` : ''}
              </span>
              <span className="ml-auto font-semibold">{formatCOP(s.total)}</span>
              {rol === 'admin' && (
                <button
                  type="button"
                  aria-label={`Anular ${s.numero}`}
                  onClick={() => {
                    const motivo = window.prompt(`¿Por qué se anula ${s.numero}? El stock vuelve al inventario.`)
                    if (motivo?.trim()) onVoid(s.id, motivo.trim())
                  }}
                  className="text-xs font-semibold text-rojo"
                >
                  Anular
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
