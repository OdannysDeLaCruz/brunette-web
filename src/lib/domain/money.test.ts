import { describe, expect, it } from 'vitest'
import { formatCOP, roundToHundred } from './money'

describe('money', () => {
  it('formats COP with dot thousands and no decimals', () => {
    expect(formatCOP(18900)).toBe('$18.900')
    expect(formatCOP(150000)).toBe('$150.000')
    expect(formatCOP(900)).toBe('$900')
    expect(formatCOP(1234567)).toBe('$1.234.567')
  })
  it('rounds to the nearest hundred', () => {
    expect(roundToHundred(20825)).toBe(20800)
    expect(roundToHundred(20850)).toBe(20900)
  })
})
