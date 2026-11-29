import { describe, expect, it } from 'vitest'
import { ENTRY_COLUMNS, parseEntriesCsv, type EntryCatalog } from './entries'

const catalog: EntryCatalog = {
  products: [
    { id: 'p1', nombre: 'Cabello Jumbo Premium', unidad: 'unidad' },
    { id: 'p2', nombre: 'Pelo Pesado', unidad: 'gramo' },
    { id: 'p3', nombre: 'Gel Edge Control', unidad: 'unidad' },
  ],
  variants: [
    { id: 'v1', product_id: 'p1', nombre_color: 'Negro natural', codigo_color: '1B' },
    { id: 'v2', product_id: 'p1', nombre_color: 'Miel', codigo_color: '27' },
    { id: 'v3', product_id: 'p2', nombre_color: 'Negro natural', codigo_color: '1B' },
    { id: 'v4', product_id: 'p3', nombre_color: null, codigo_color: null },
  ],
}

const csv = (...rows: string[]) => [ENTRY_COLUMNS.join(','), ...rows].join('\n')

describe('parseEntriesCsv', () => {
  it('resolves a variant by id and by product + color code', () => {
    const r = parseEntriesCsv(csv('v1,,,10,2000', ',cabello jumbo premium,27,5,"2.400"', ',Gel Edge Control,,3,7000'), catalog)
    expect(r.errors).toEqual([])
    expect(r.items).toEqual([
      { variantId: 'v1', label: 'Cabello Jumbo Premium · 1B', cantidad: 10, costo_unitario: 2000 },
      { variantId: 'v2', label: 'Cabello Jumbo Premium · 27', cantidad: 5, costo_unitario: 2400 },
      { variantId: 'v4', label: 'Gel Edge Control', cantidad: 3, costo_unitario: 7000 },
    ])
  })

  it('accepts decimal per-gram costs with a comma', () => {
    const r = parseEntriesCsv(csv(',Pelo Pesado,1B,1000,"40,5"'), catalog)
    expect(r.items[0]).toMatchObject({ variantId: 'v3', cantidad: 1000, costo_unitario: 40.5 })
  })

  it('reports an unknown product with its row number', () => {
    const r = parseEntriesCsv(csv('v1,,,10,2000', ',Producto Fantasma,,2,1000'), catalog)
    expect(r.errors).toEqual([{ row: 3, message: 'No se encontró “Producto Fantasma”.' }])
  })

  it('rejects quantity 0', () => {
    const r = parseEntriesCsv(csv('v1,,,0,2000'), catalog)
    expect(r.errors[0]).toMatchObject({ row: 2 })
    expect(r.items).toEqual([])
  })

  it('asks for the color when the product has several', () => {
    const r = parseEntriesCsv(csv(',Cabello Jumbo Premium,,2,1000'), catalog)
    expect(r.errors[0].message).toMatch(/color_codigo/)
  })
})
