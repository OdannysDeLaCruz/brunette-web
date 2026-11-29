import { describe, expect, it } from 'vitest'
import { bogotaDate, catalogCacheLife } from './time'

describe('catalogCacheLife', () => {
  it('revalidates no later than the next Bogotá midnight', () => {
    expect(catalogCacheLife(new Date('2027-01-01T04:30:00Z')).revalidate).toBe(1800) // 23:30 en Bogotá
  })
  it('caps at one hour during the day and never goes below one minute', () => {
    expect(catalogCacheLife(new Date('2026-12-01T17:00:00Z')).revalidate).toBe(3600)
    expect(catalogCacheLife(new Date('2027-01-01T04:59:50Z')).revalidate).toBe(60)
  })
})

describe('bogotaDate', () => {
  it('returns the calendar date in Bogotá (UTC-5)', () => {
    expect(bogotaDate(new Date('2027-01-01T04:30:00Z'))).toBe('2026-12-31')
    expect(bogotaDate(new Date('2027-01-01T05:30:00Z'))).toBe('2027-01-01')
  })
})
