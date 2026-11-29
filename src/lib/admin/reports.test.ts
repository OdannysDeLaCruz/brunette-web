import { describe, expect, it } from 'vitest'
import { groupByMonth, LINES_HEADER, rangeFor, toCsvDaily, toCsvLines, type ExportLine } from './reports'

// 29 nov 2026, domingo, 10:00 en Bogotá
const now = new Date('2026-11-29T15:00:00Z')

describe('rangeFor', () => {
  it('computes Bogotá ranges for each preset', () => {
    expect(rangeFor('hoy', now)).toEqual({ desde: '2026-11-29', hasta: '2026-11-29' })
    expect(rangeFor('ayer', now)).toEqual({ desde: '2026-11-28', hasta: '2026-11-28' })
    expect(rangeFor('semana', now)).toEqual({ desde: '2026-11-23', hasta: '2026-11-29' })
    expect(rangeFor('mes', now)).toEqual({ desde: '2026-11-01', hasta: '2026-11-29' })
    expect(rangeFor('mes_anterior', now)).toEqual({ desde: '2026-10-01', hasta: '2026-10-31' })
  })
  it('uses Bogotá, not UTC, late at night', () => {
    expect(rangeFor('hoy', new Date('2026-11-30T04:30:00Z'))).toEqual({ desde: '2026-11-29', hasta: '2026-11-29' })
  })
})

describe('groupByMonth', () => {
  it('adds up days by month', () => {
    expect(
      groupByMonth([
        { fecha: '2026-10-30', ventas: 100, base: 40, ganancia: 60, n_ventas: 1 },
        { fecha: '2026-11-01', ventas: 200, base: 50, ganancia: 150, n_ventas: 2 },
        { fecha: '2026-11-02', ventas: 300, base: 100, ganancia: 200, n_ventas: 3 },
      ]),
    ).toEqual([
      { fecha: '2026-10', ventas: 100, base: 40, ganancia: 60, n_ventas: 1 },
      { fecha: '2026-11', ventas: 500, base: 150, ganancia: 350, n_ventas: 5 },
    ])
  })
})

describe('CSV exports', () => {
  it('daily summary has a BOM and Spanish headers', () => {
    const csv = toCsvDaily([{ fecha: '2026-11-29', ventas: 53700, base: 25000, ganancia: 28700, n_ventas: 2 }])
    expect(csv.startsWith('﻿')).toBe(true)
    expect(csv.slice(1).split(/\r?\n/)).toEqual(['fecha,ventas,base,ganancia,numero_ventas', '2026-11-29,53700,25000,28700,2'])
  })

  it('line detail uses the exact spec columns', () => {
    expect(LINES_HEADER).toEqual(['fecha', 'canal', 'numero', 'producto', 'color', 'cantidad', 'unidad', 'precio_lista', 'precio_cobrado', 'total', 'costo', 'ganancia', 'medio_pago', 'vendedora'])
    const line: ExportLine = {
      fecha: '2026-11-29', canal: 'local', numero: 'V1001', producto: 'Cabello Jumbo Premium', color: '1B', cantidad: 2, unidad: 'unidad',
      precio_lista: 18900, precio_unitario: 18900, total: 37800, costo: 18000, ganancia: 19800, medio_pago: 'efectivo', vendedora: 'Ana',
    }
    const csv = toCsvLines([line, { ...line, costo: null, ganancia: null, vendedora: null }])
    expect(csv.slice(1).split(/\r?\n/)).toEqual([
      LINES_HEADER.join(','),
      '2026-11-29,local,V1001,Cabello Jumbo Premium,1B,2,unidad,18900,18900,37800,18000,19800,efectivo,Ana',
      '2026-11-29,local,V1001,Cabello Jumbo Premium,1B,2,unidad,18900,18900,37800,,,efectivo,',
    ])
  })
})
