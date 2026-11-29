import { describe, expect, it } from 'vitest'
import { parseFilter } from './filter-params'

describe('parseFilter', () => {
  it('maps query params to a catalog filter', () => {
    expect(parseFilter({ q: ' jumbo ', familia: 'Rubio', hoy: '1', descuento: '1', orden: 'precio_asc' })).toEqual({
      q: 'jumbo',
      familia: 'Rubio',
      disponibleHoy: true,
      enDescuento: true,
      orden: 'precio_asc',
    })
  })
  it('ignores unknown order values and arrays', () => {
    expect(parseFilter({ orden: 'hack', q: ['a', 'b'] })).toEqual({})
  })
  it('merges a base filter (category)', () => {
    expect(parseFilter({}, { categorySlug: 'trenzas' })).toEqual({ categorySlug: 'trenzas' })
  })
})
