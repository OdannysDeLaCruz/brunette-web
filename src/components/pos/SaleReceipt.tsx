'use client'

import { formatCOP, formatUnitCost } from '@/lib/domain/money'
import { formatQty } from '@/lib/domain/units'

export type SaleResult = {
  ok: true
  id: string
  numero: string
  total: number
  medio_pago: string
  tipo_cliente: string
  created_at: string
  items: { nombre: string; color: string | null; unidad: 'unidad' | 'gramo'; cantidad: number; precio_lista: number; precio_unitario: number; total: number }[]
}

const MEDIO: Record<string, string> = { efectivo: 'Efectivo', nequi: 'Nequi', daviplata: 'Daviplata' }

/** Resumen de la venta para enviar por WhatsApp (sin número fijo: la vendedora elige el chat). */
export function receiptText(s: SaleResult, tienda: string): string {
  const lines = s.items.map((i) => `• ${i.nombre}${i.color ? ` ${i.color}` : ''} — ${formatQty(i.cantidad, i.unidad)} × ${formatUnitCost(i.precio_unitario)}${i.unidad === 'gramo' ? '/g' : ''} = ${formatCOP(i.total)}`)
  return [`${tienda} · Compra ${s.numero}`, ...lines, `Total: ${formatCOP(s.total)} (${MEDIO[s.medio_pago] ?? s.medio_pago})`, '¡Gracias por tu compra!'].join('\n')
}

export function SaleReceipt({ sale, tienda, vuelta, onNew }: { sale: SaleResult; tienda: string; vuelta: number | null; onNew: () => void }) {
  return (
    <section className="space-y-4 rounded-3xl bg-menta p-5 text-center">
      <p className="text-sm font-semibold text-exito">✓ Venta registrada</p>
      <p className="text-3xl font-black">{sale.numero}</p>
      <p className="text-4xl font-black">{formatCOP(sale.total)}</p>
      {vuelta !== null && vuelta > 0 && <p className="text-lg font-bold">Vuelta {formatCOP(vuelta)}</p>}
      <ul className="space-y-1 text-left text-sm">
        {sale.items.map((i, n) => (
          <li key={n} className="flex justify-between gap-2">
            <span className="truncate">
              {i.nombre}
              {i.color ? ` · ${i.color}` : ''}
            </span>
            <span className="shrink-0 text-gris">
              {formatQty(i.cantidad, i.unidad)} × {formatUnitCost(i.precio_unitario)}
              {i.unidad === 'gramo' ? '/g' : ''}
            </span>
          </li>
        ))}
      </ul>
      <a
        href={`https://wa.me/?text=${encodeURIComponent(receiptText(sale, tienda))}`}
        target="_blank"
        rel="noopener noreferrer"
        className="flex h-12 items-center justify-center rounded-2xl bg-white font-bold"
      >
        Enviar resumen por WhatsApp
      </a>
      <button type="button" onClick={onNew} className="h-14 w-full rounded-2xl bg-tinta text-lg font-black text-white">
        Nueva venta
      </button>
    </section>
  )
}
