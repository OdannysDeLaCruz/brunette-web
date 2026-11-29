import type { CustomerType } from '@/lib/domain/customer-price'
import { withinCap } from '@/lib/domain/customer-price'
import { formatQty, isValidQty, lineAmount, type Unit } from '@/lib/domain/units'
import type { PaymentMethod } from './cash'

/** Línea de la venta en curso en el POS. `price` es por unidad o por gramo. */
export type PosLine = {
  variantId: string
  name: string
  color: string | null
  unit: Unit
  min: number
  step: number
  qty: number
  /** precio de lista del tipo de cliente elegido */
  listPrice: number
  /** precio cobrado (puede ser menor que el de lista, con tope para la vendedora) */
  price: number
  /** stock disponible */
  maxQty: number
  /** solo para el admin: costo promedio, para avisar si vende por debajo */
  cost?: number | null
}

export type SalePayload = {
  idempotency_key: string
  tipo_cliente: CustomerType
  medio_pago: PaymentMethod
  items: { variant_id: string; cantidad: number; precio_unitario: number }[]
}

export const lineLabel = (l: Pick<PosLine, 'name' | 'color'>) => (l.color ? `${l.name} · ${l.color}` : l.name)
export const lineTotal = (l: PosLine) => lineAmount(l.price, l.qty, l.unit)
export const saleTotal = (lines: PosLine[]) => lines.reduce((a, l) => a + lineTotal(l), 0)

export function buildSalePayload(lines: PosLine[], tipo: CustomerType, medio: PaymentMethod, key: string): SalePayload {
  return {
    idempotency_key: key,
    tipo_cliente: tipo,
    medio_pago: medio,
    items: lines.map((l) => ({ variant_id: l.variantId, cantidad: l.qty, precio_unitario: l.price })),
  }
}

/** Misma validación que hace SQL, para avisar antes de cobrar. La verdad la decide pos_create_sale. */
export function validateSaleLocally(lines: PosLine[], rol: 'admin' | 'vendedor', capPct: number): string[] {
  if (!lines.length) return ['Agrega productos a la venta.']
  const out: string[] = []
  for (const l of lines) {
    const label = lineLabel(l)
    if (!isValidQty(l.qty, { unit: l.unit, min: l.min, step: l.step }))
      out.push(`${label}: la cantidad debe ser de ${formatQty(l.min, l.unit)} en saltos de ${formatQty(l.step, l.unit)}.`)
    else if (l.qty > l.maxQty) out.push(`${label}: solo hay ${formatQty(l.maxQty, l.unit)}.`)
    if (l.price < 0) out.push(`${label}: el precio no puede ser negativo.`)
    else if (!withinCap(l.listPrice, l.price, rol, capPct)) out.push(`${label}: descuento máximo ${capPct}%.`)
  }
  return out
}

/** Mensaje para la pantalla a partir del error que devuelve pos_create_sale. */
export function saleErrorMessage(e: { error: string; variant_id?: string; stock?: number; tope?: number }, lines: PosLine[]): string {
  const l = lines.find((x) => x.variantId === e.variant_id)
  const label = l ? lineLabel(l) : 'Un producto'
  switch (e.error) {
    case 'no_open_cash':
      return 'No hay caja abierta. Abre la caja para vender.'
    case 'no_stock':
      return `${label}: solo quedan ${formatQty(e.stock ?? 0, l?.unit ?? 'unidad')} en el sistema.`
    case 'discount_cap':
      return `${label}: descuento máximo ${e.tope ?? ''}%.`
    case 'invalid_qty':
      return `${label}: cantidad no válida.`
    case 'invalid_price':
      return `${label}: precio no válido.`
    case 'not_found':
      return `${label} ya no está disponible.`
    default:
      return 'No se pudo registrar la venta. Intenta de nuevo.'
  }
}
