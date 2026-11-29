const fmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Bogota',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** Fecha de calendario (YYYY-MM-DD) en Valledupar/Bogotá. */
export function bogotaDate(now: Date): string {
  return fmt.format(now)
}
