import { describe, expect, it } from 'vitest'
import { lineCost, weightedAverageCost } from './costing'

describe('weightedAverageCost', () => {
  it('averages 10 @ 2000 with 10 @ 2400', () => expect(weightedAverageCost(10, 2000, 10, 2400)).toBe(2200))
  it('uses the entry cost when there is no stock', () => expect(weightedAverageCost(0, 2000, 5, 2500)).toBe(2500))
  it('uses the entry cost when there is no previous cost', () => expect(weightedAverageCost(3, null, 5, 2500)).toBe(2500))
  it('keeps 4 decimals for per-gram costs', () => expect(weightedAverageCost(2350, 40.5, 1000, 44)).toBe(41.5448))
  it('treats negative stock like no stock', () => expect(weightedAverageCost(-2, 2000, 5, 2500)).toBe(2500))
})

describe('lineCost', () => {
  it('rounds qty × unit cost to whole pesos', () => expect(lineCost(150, 41.5448)).toBe(6232))
  it('is null without a cost', () => expect(lineCost(2, null)).toBeNull())
})
