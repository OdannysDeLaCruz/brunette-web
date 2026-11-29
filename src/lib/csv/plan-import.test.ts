import { describe, expect, it } from 'vitest'
import { exportCsv } from './export'
import { parseCsv } from './parse'
import { describeStockChanges, planImport, type ExistingCatalog } from './plan-import'

const catalog: ExistingCatalog = {
  categories: [{ id: 'c1', nombre: 'Trenzas' }],
  products: [
    { id: 'p1', nombre: 'Cabello Jumbo Premium', categoryName: 'Trenzas', descripcion: 'Fibra suave', peso_g: 165, precio: 18900, descuento_pct: null, activo: true, nuevo: false, destacado: true, unidad: 'unidad', minimo: 1, salto: 1, precio_peinadora: 15000, precio_mayorista: null },
    { id: 'p2', nombre: 'Pelo Pesado', categoryName: 'Trenzas', descripcion: '', peso_g: null, precio: 80, descuento_pct: null, activo: true, nuevo: false, destacado: false, unidad: 'gramo', minimo: 100, salto: 50, precio_peinadora: null, precio_mayorista: null },
  ],
  variants: [
    { id: 'v1', product_id: 'p1', nombre_color: 'Negro natural', codigo_color: '1B', muestra_hex: '#1b1512', familia_color: 'Negro', precio: null, stock: 40, dias_entrega: null, oculta: false, costo: 9000 },
    { id: 'v3', product_id: 'p2', nombre_color: null, codigo_color: null, muestra_hex: null, familia_color: null, precio: null, stock: 2350, dias_entrega: null, oculta: true, costo: 40.5 },
    { id: 'v2', product_id: 'p1', nombre_color: 'Miel', codigo_color: '27', muestra_hex: '#c27f3d', familia_color: 'Rubio', precio: 22000, stock: 12, dias_entrega: null, oculta: false, costo: null },
  ],
  images: [{ product_id: 'p1', variant_id: 'v1', url: 'https://x.test/1b.jpg' }],
}

const H = 'producto_id,variante_id,producto,categoria,descripcion,peso_g,precio,descuento_pct,color_nombre,color_codigo,color_hex,familia_color,precio_color,stock,dias_entrega,activo,nuevo,destacado,imagenes,unidad,minimo,salto'
const csv = (...rows: string[]) => [H, ...rows].join('\n')
const H2 = `${H},costo,precio_peinadora,precio_mayorista`
const csv2 = (...rows: string[]) => [H2, ...rows].join('\n')

describe('planImport', () => {
  it('a row with existing IDs and a new name updates the product without touching the slug', () => {
    const { rows } = parseCsv(csv('p1,v1,Jumbo Premium X,Trenzas,Fibra suave,165,18900,,Negro natural,1B,#1b1512,Negro,,40,,si,no,si,'))
    const plan = planImport(rows, catalog)
    expect(plan.errors).toEqual([])
    expect(plan.productUpdates).toEqual([{ id: 'p1', changes: { nombre: 'Jumbo Premium X' } }])
    expect(plan.productUpdates[0].changes).not.toHaveProperty('slug')
    expect(plan.productCreates).toEqual([])
  })

  it('updates variant stock and price by ID', () => {
    const { rows } = parseCsv(csv('p1,v2,Cabello Jumbo Premium,Trenzas,Fibra suave,165,18900,,Miel,27,#c27f3d,Rubio,23000,5,,si,no,si,'))
    expect(planImport(rows, catalog).variantUpdates).toEqual([{ id: 'v2', changes: { precio: 23000, stock: 5 } }])
  })

  it('rows without IDs and the same product name create one product with several colors', () => {
    const { rows } = parseCsv(
      csv(
        ',,Trenza Kanekalon,Trenzas,Nueva,120,21000,,Negro,1B,#111111,Negro,,10,,si,si,no,',
        ',,Trenza Kanekalon,Trenzas,Nueva,120,21000,,Miel,27,#c27f3d,Rubio,,0,5,si,si,no,',
      ),
    )
    const plan = planImport(rows, catalog)
    expect(plan.errors).toEqual([])
    expect(plan.productCreates).toHaveLength(1)
    expect(plan.productCreates[0]).toMatchObject({ nombre: 'Trenza Kanekalon', precio: 21000, hasColors: true, nuevo: true })
    expect(plan.variantCreates.map((v) => v.codigo_color)).toEqual(['1B', '27'])
    expect(plan.variantCreates[1]).toMatchObject({ stock: 0, dias_entrega: 5, oculta: false })
  })

  it('a product without color columns gets one hidden variant', () => {
    const { rows } = parseCsv(csv(',,Gel Fijador,Cuidado,,100,15900,,,,,,,8,,si,no,no,'))
    const plan = planImport(rows, catalog)
    expect(plan.productCreates[0].hasColors).toBe(false)
    expect(plan.variantCreates).toEqual([expect.objectContaining({ oculta: true, stock: 8 })])
  })

  it('a row without IDs for an existing product and color is an error', () => {
    const { rows } = parseCsv(csv(',,Cabello Jumbo Premium,Trenzas,,,18900,,Negro natural,1B,,,,3,,si,,,'))
    const plan = planImport(rows, catalog)
    expect(plan.errors).toEqual([{ row: 2, message: 'Cabello Jumbo Premium 1B ya existe: exporta el catálogo para obtener los IDs y edita esa fila.' }])
  })

  it('a new color for an existing product (no IDs) is added to that product', () => {
    const { rows } = parseCsv(csv(',,Cabello Jumbo Premium,Trenzas,,,18900,,Rubio platino,613,#efd9a6,Rubio,,4,,si,,,'))
    const plan = planImport(rows, catalog)
    expect(plan.errors).toEqual([])
    expect(plan.productCreates).toEqual([])
    expect(plan.variantCreates).toEqual([expect.objectContaining({ productId: 'p1', codigo_color: '613' })])
  })

  it('never deletes: products missing from the file are not touched', () => {
    const { rows } = parseCsv(csv(',,Gel Fijador,Cuidado,,100,15900,,,,,,,8,,si,no,no,'))
    const plan = planImport(rows, catalog)
    expect(JSON.stringify(plan)).not.toContain('"p1"')
  })

  it('flags categories that do not exist', () => {
    const { rows } = parseCsv(csv(',,Peluca Lace,Pelucas,,300,180000,,,,,,,2,,si,si,no,', ',,Gel Fijador,Cuidado,,100,15900,,,,,,,8,,si,no,no,'))
    expect(planImport(rows, catalog).newCategories).toEqual(['Pelucas', 'Cuidado'])
  })

  it('collects image URLs that are not already stored', () => {
    const { rows } = parseCsv(csv('p1,v1,Cabello Jumbo Premium,Trenzas,Fibra suave,165,18900,,Negro natural,1B,#1b1512,Negro,,40,,si,no,si,https://x.test/1b.jpg|https://x.test/1b-2.jpg'))
    expect(planImport(rows, catalog).imageUrls).toEqual([{ target: 'variant', key: 'v1', urls: ['https://x.test/1b-2.jpg'] }])
  })

  it('requires a price for new products', () => {
    const { rows } = parseCsv(csv(',,Sin Precio,Cuidado,,,,,,,,,,1,,si,,,'))
    expect(planImport(rows, catalog).errors).toEqual([{ row: 2, message: 'Falta el precio para crear “Sin Precio”.' }])
  })

  it('reports an unknown producto_id', () => {
    const { rows } = parseCsv(csv('zz,,X,,,,1000,,,,,,,1,,si,,,'))
    expect(planImport(rows, catalog).errors[0]).toEqual({ row: 2, message: 'producto_id “zz” no existe.' })
  })
})

describe('weight columns', () => {
  it('creates a product sold by grams with minimum and step', () => {
    const { rows, errors } = parseCsv(csv(',,Pelo Liso Granel,Trenzas,,,90,,,,,,,1500,,si,si,no,,gramo,100,50'))
    expect(errors).toEqual([])
    const plan = planImport(rows, catalog)
    expect(plan.productCreates[0]).toMatchObject({ nombre: 'Pelo Liso Granel', precio: 90, unidad: 'gramo', minimo: 100, salto: 50 })
    expect(plan.variantCreates[0]).toMatchObject({ stock: 1500, oculta: true })
  })
  it('accepts "g" and "gramos" and rejects unknown units', () => {
    expect(parseCsv(csv(',,A,,,,90,,,,,,,1,,si,,,,g,100,50')).rows[0].unidad).toBe('gramo')
    expect(parseCsv(csv(',,A,,,,90,,,,,,,1,,si,,,,gramos,100,50')).rows[0].unidad).toBe('gramo')
    expect(parseCsv(csv(',,A,,,,90,,,,,,,1,,si,,,,kilo,,')).errors[0].message).toBe('Columna unidad: usa “unidad” o “gramo”.')
  })
  it('files without the new columns keep working (unidad stays as is)', () => {
    const { rows } = parseCsv(csv('p2,v3,Pelo Pesado,Trenzas,,,80,,,,,,,2000,,si,no,no,'))
    const plan = planImport(rows, catalog)
    expect(plan.productUpdates).toEqual([])
    expect(plan.variantUpdates).toEqual([{ id: 'v3', changes: { stock: 2000 } }])
  })
})

describe('describeStockChanges', () => {
  it('lists each stock change with product, color, current and new value', () => {
    const { rows } = parseCsv(csv('p1,v2,Cabello Jumbo Premium,Trenzas,Fibra suave,165,18900,,Miel,27,#c27f3d,Rubio,22000,5,,si,no,si,'))
    expect(describeStockChanges(planImport(rows, catalog), catalog)).toEqual([{ label: 'Cabello Jumbo Premium · 27', from: 12, to: 5 }])
  })
})

describe('parseCsv', () => {
  it('reports a non-numeric price with the right row number (header is row 1)', () => {
    const { errors } = parseCsv(csv(',,Ok,,,,1000,,,,,,,1,,si,,,', ',,Malo,,,,abc,,,,,,,1,,si,,,'))
    expect(errors).toEqual([{ row: 3, message: 'Columna precio: “abc” no es un número.' }])
  })

  it('accepts semicolons, a BOM and accented "sí"', () => {
    const text = '﻿' + H.replaceAll(',', ';') + '\n;;Gel;Cuidado;;100;15900;;;;;;;8;;sí;no;no;'
    const { rows, errors } = parseCsv(text)
    expect(errors).toEqual([])
    expect(rows[0]).toMatchObject({ producto: 'Gel', precio: 15900, activo: true, nuevo: false })
  })
})

describe('exportCsv round trip', () => {
  it('export → parse → plan on the same catalog produces no changes', () => {
    const text = exportCsv(catalog)
    const { rows, errors } = parseCsv(text)
    expect(errors).toEqual([])
    const plan = planImport(rows, catalog)
    expect(plan).toMatchObject({ productCreates: [], productUpdates: [], variantCreates: [], variantUpdates: [], newCategories: [], imageUrls: [], errors: [] })
  })

  it('uses exactly the spec columns in order', () => {
    expect(exportCsv(catalog).split(/\r?\n/)[0]).toBe(H2)
  })
})

describe('costs and special prices in the catalog CSV', () => {
  const jumbo1B = (costo: string, pein = '15000', may = '') =>
    `p1,v1,Cabello Jumbo Premium,Trenzas,Fibra suave,165,18900,,Negro natural,1B,#1b1512,Negro,,40,,si,no,si,https://x.test/1b.jpg,unidad,1,1,${costo},${pein},${may}`

  it('a new row carries its cost to the variant create', () => {
    const { rows, errors } = parseCsv(csv2(',,Trenza Nueva,Trenzas,,120,21000,,Negro,1B,#111111,Negro,,10,,si,no,no,,unidad,1,1,2000,,'))
    expect(errors).toEqual([])
    expect(planImport(rows, catalog).variantCreates[0]).toMatchObject({ costo: 2000, stock: 10 })
  })

  it('a changed cost goes to costChanges, not to variant updates', () => {
    const plan = planImport(parseCsv(csv2(jumbo1B('9100'))).rows, catalog)
    expect(plan.costChanges).toEqual([{ variantId: 'v1', from: 9000, to: 9100 }])
    expect(plan.variantUpdates).toEqual([])
  })

  it('accepts a decimal per-gram cost with a comma', () => {
    const { rows } = parseCsv(csv2('p2,v3,Pelo Pesado,Trenzas,,,80,,,,,,,2350,,si,no,no,,gramo,100,50,"41,5",,'))
    expect(planImport(rows, catalog).costChanges).toEqual([{ variantId: 'v3', from: 40.5, to: 41.5 }])
  })

  it('an empty cost leaves the current cost alone', () => {
    expect(planImport(parseCsv(csv2(jumbo1B(''))).rows, catalog).costChanges).toEqual([])
  })

  it('special prices update the product; empty clears them', () => {
    const plan = planImport(parseCsv(csv2(jumbo1B('9000', '', '13500'))).rows, catalog)
    expect(plan.productUpdates).toEqual([{ id: 'p1', changes: { precio_peinadora: null, precio_mayorista: 13500 } }])
  })

  it('files without the new columns keep special prices and costs', () => {
    const plan = planImport(parseCsv(csv('p1,v1,Cabello Jumbo Premium,Trenzas,Fibra suave,165,18900,,Negro natural,1B,#1b1512,Negro,,40,,si,no,si,')).rows, catalog)
    expect(plan).toMatchObject({ productUpdates: [], variantUpdates: [], costChanges: [] })
  })

  it('rejects a negative or non-numeric cost', () => {
    const { errors } = parseCsv(csv2(jumbo1B('abc')))
    expect(errors[0].message).toMatch(/costo/)
  })
})

