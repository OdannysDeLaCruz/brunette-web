/** Límite simple en memoria (por instancia). Suficiente para frenar spam en v1. */
export function createRateLimiter(max: number, windowMs: number) {
  const hits = new Map<string, number[]>()
  return {
    hit(key: string, now = Date.now()): boolean {
      const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs)
      if (recent.length >= max) {
        hits.set(key, recent)
        return false
      }
      recent.push(now)
      hits.set(key, recent)
      return true
    },
  }
}
export type RateLimiter = ReturnType<typeof createRateLimiter>

export const orderLimiter = createRateLimiter(5, 10 * 60 * 1000)
