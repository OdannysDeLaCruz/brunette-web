import { describe, expect, it } from 'vitest'
import { buildSalePayload, lineTotal, saleTotal, validateSaleLocally, type PosLine } from './sale'

const line = (over: Partial<PosLine> = {}): PosLine => ({
  variantId: 'v1',
  name: 'Cabello Jumbo Premium',
  color: '1B',
  unit: 'unidad',
  min: 1,
  step: 1,
  qty: 2,
  listPrice: 15000,
  price: 15000,
  maxQty: 40,
  ...over,
})

describe('sale helpers', () => {
  it('builds the payload for pos_create_sale', () => {
    expect(buildSalePayload([line({ price: 14000 })], 'peinadora', 'nequi', 'k1')).toEqual({
      idempotency_key: 'k1',
      tipo_cliente: 'peinadora',
      medio_pago: 'nequi',
      items: [{ variant_id: 'v1', cantidad: 2, precio_unitario: 14000 }],
    })
  })

  it('totals per gram round each line to the hundred', () => {
    const g = line({ unit: 'gramo', min: 100, step: 50, qty: 150, listPrice: 80, price: 80 })
    expect(lineTotal(g)).toBe(12000)
    expect(saleTotal([g, line()])).toBe(42000)
  })

  it('validates locally with Spanish messages', () => {
    expect(validateSaleLocally([], 'vendedor', 20)).toEqual(['Agrega productos a la venta.'])
    expect(validateSaleLocally([line({ price: 11900 })], 'vendedor', 20)).toEqual(['Cabello Jumbo Premium · 1B: descuento máximo 20%.'])
    expect(validateSaleLocally([line({ price: 11900 })], 'admin', 20)).toEqual([])
    expect(validateSaleLocally([line({ qty: 41 })], 'vendedor', 20)).toEqual(['Cabello Jumbo Premium · 1B: solo hay 40.'])
    expect(validateSaleLocally([line({ unit: 'gramo', min: 100, step: 50, qty: 120, maxQty: 2350 })], 'vendedor', 20)).toEqual([
      'Cabello Jumbo Premium · 1B: la cantidad debe ser de 100 g en saltos de 50 g.',
    ])
    expect(validateSaleLocally([line({ price: -1 })], 'admin', 20)).toEqual(['Cabello Jumbo Premium · 1B: el precio no puede ser negativo.'])
  })
})
