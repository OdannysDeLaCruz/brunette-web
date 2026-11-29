/** Costo promedio ponderado tras una entrada. Sin stock (≤ 0) o sin costo previo, vale el costo de la entrada. 4 decimales. */
export function weightedAverageCost(stock: number, cost: number | null, qty: number, unitCost: number): number {
  if (stock <= 0 || cost === null) return round4(unitCost)
  return round4((stock * cost + qty * unitCost) / (stock + qty))
}

/** Costo total de una línea, a peso entero; null si la variante no tiene costo. */
export function lineCost(qty: number, unitCost: number | null): number | null {
  return unitCost === null ? null : Math.round(qty * unitCost)
}

const round4 = (n: number) => Math.round(n * 10000) / 10000
