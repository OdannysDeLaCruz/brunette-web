import { describe, expect, it } from 'vitest'
import { slugify, uniqueSlug } from './slug'

describe('slugify', () => {
  it('removes accents, symbols and spaces', () => {
    expect(slugify('Ombré Miel 1B/27')).toBe('ombre-miel-1b-27')
    expect(slugify('  Trenza Pre-estirada 26"  ')).toBe('trenza-pre-estirada-26')
    expect(slugify('Ñame & Piña')).toBe('name-pina')
  })
  it('never returns an empty slug', () => {
    expect(slugify('!!!')).toBe('producto')
  })
})

describe('uniqueSlug', () => {
  it('adds a numeric suffix when taken', async () => {
    const taken = new Set(['jumbo', 'jumbo-2'])
    expect(await uniqueSlug('jumbo', async (s) => taken.has(s))).toBe('jumbo-3')
    expect(await uniqueSlug('nuevo', async (s) => taken.has(s))).toBe('nuevo')
  })
})
