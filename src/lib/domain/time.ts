const fmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Bogota',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/**
 * Vida de la caché del catálogo: como máximo 1 hora y nunca más allá de la próxima medianoche de Bogotá
 * (cuando empiezan o vencen descuentos y banners). Bogotá es UTC−5 todo el año.
 */
export function catalogCacheLife(now: Date): { stale: number; revalidate: number; expire: number } {
  const nextMidnight = new Date(`${bogotaDate(now)}T00:00:00-05:00`).getTime() + 24 * 3600 * 1000
  const secs = Math.ceil((nextMidnight - now.getTime()) / 1000)
  const revalidate = Math.max(60, Math.min(3600, secs))
  return { stale: 60, revalidate, expire: Math.max(revalidate, 86400) }
}

/** Fecha de calendario (YYYY-MM-DD) en Valledupar/Bogotá. */
export function bogotaDate(now: Date): string {
  return fmt.format(now)
}
