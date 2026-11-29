import { describe, expect, it } from 'vitest'
import { bogotaDate } from './time'

describe('bogotaDate', () => {
  it('returns the calendar date in Bogotá (UTC-5)', () => {
    expect(bogotaDate(new Date('2027-01-01T04:30:00Z'))).toBe('2026-12-31')
    expect(bogotaDate(new Date('2027-01-01T05:30:00Z'))).toBe('2027-01-01')
  })
})
