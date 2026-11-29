export function roundToHundred(n: number): number {
  return Math.round(n / 100) * 100
}

export function formatCOP(n: number): string {
  const digits = Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `$${digits}`
}
