/** Normaliza un celular colombiano a 10 dígitos (3XXXXXXXXX) o devuelve null. */
export function normalizeColombianMobile(input: string): string | null {
  let d = input.replace(/\D/g, '')
  if (d.length === 12 && d.startsWith('57')) d = d.slice(2)
  return /^3\d{9}$/.test(d) ? d : null
}
