export function roundToHundred(n: number): number {
  return Math.round(n / 100) * 100
}

export function formatCOP(n: number): string {
  const digits = Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `$${digits}`
}

/** Costo unitario: entero como pesos; con decimales (por gramo) con dos decimales y coma. */
export function formatUnitCost(n: number): string {
  if (Number.isInteger(n)) return formatCOP(n)
  const [int, dec] = n.toFixed(2).split('.')
  return `$${int.replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${dec}`
}
