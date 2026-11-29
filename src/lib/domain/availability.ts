export type Availability =
  | { kind: 'in_stock'; stock: number }
  | { kind: 'backorder'; days: number }
  | { kind: 'sold_out' }

export function getAvailability(v: { stock: number; dias_entrega: number | null }): Availability {
  if (v.stock > 0) return { kind: 'in_stock', stock: v.stock }
  if (v.dias_entrega != null && v.dias_entrega > 0) return { kind: 'backorder', days: v.dias_entrega }
  return { kind: 'sold_out' }
}

/** null = sin tope (bajo pedido); 0 = no se puede pedir. */
export function maxOrderQty(a: Availability): number | null {
  if (a.kind === 'in_stock') return a.stock
  if (a.kind === 'backorder') return null
  return 0
}

export function availabilityLabel(a: Availability): string {
  if (a.kind === 'in_stock') return a.stock <= 10 ? `Disponible hoy · quedan ${a.stock}` : 'Disponible hoy'
  if (a.kind === 'backorder') return `Llega en ${a.days} ${a.days === 1 ? 'día' : 'días'}`
  return 'Agotado'
}
