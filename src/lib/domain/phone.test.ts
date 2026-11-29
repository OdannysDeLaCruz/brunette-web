import { describe, expect, it } from 'vitest'
import { normalizeColombianMobile } from './phone'

describe('normalizeColombianMobile', () => {
  it.each(['300 123 4567', '+57 3001234567', '57-300-123-4567', '(300)1234567', '3001234567'])('normalizes %s', (s) => {
    expect(normalizeColombianMobile(s)).toBe('3001234567')
  })
  it.each(['12345', '6015551234', '', '30012345678'])('rejects %s', (s) => {
    expect(normalizeColombianMobile(s)).toBeNull()
  })
})
