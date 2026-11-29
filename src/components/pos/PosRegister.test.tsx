import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { PosProduct } from '@/lib/pos/search'
import { usePosSale } from '@/lib/pos/store'
import { NoCash } from './NoCash'
import { PosRegister, type PosRegisterProps } from './PosRegister'

const jumbo: PosProduct = {
  productId: 'p1',
  nombre: 'Cabello Jumbo Premium',
  unidad: 'unidad',
  minimo: 1,
  salto: 1,
  imagen: null,
  variants: [
    { variantId: 'v1', color: '1B', hex: '#111', stock: 40, prices: { publico: 18900, peinadora: 15000, mayorista: 13500 }, cost: 9000 },
    { variantId: 'v2', color: 'BUG', hex: '#600', stock: 0, prices: { publico: 18900, peinadora: 15000, mayorista: 13500 }, cost: 9000 },
  ],
}
const pelo: PosProduct = {
  productId: 'p2',
  nombre: 'Pelo Pesado',
  unidad: 'gramo',
  minimo: 100,
  salto: 50,
  imagen: null,
  variants: [{ variantId: 'v3', color: null, hex: null, stock: 2350, prices: { publico: 80, peinadora: 70, mayorista: 62 } }],
}
const withoutCost = (p: PosProduct): PosProduct => ({ ...p, variants: p.variants.map(({ cost: _c, ...v }) => v) })

function setup(over: Partial<PosRegisterProps> = {}) {
  const props: PosRegisterProps = {
    rol: 'vendedor',
    cap: 20,
    quick: [withoutCost(jumbo), pelo],
    today: [],
    search: vi.fn().mockResolvedValue([]),
    createSale: vi.fn().mockResolvedValue({ ok: true, id: 's1', numero: 'V1001', total: 37800, medio_pago: 'efectivo', tipo_cliente: 'publico', created_at: '2026-11-29T15:00:00Z', items: [{ nombre: 'Cabello Jumbo Premium', color: '1B', unidad: 'unidad', cantidad: 2, precio_lista: 18900, precio_unitario: 18900, total: 37800 }] }),
    voidSale: vi.fn().mockResolvedValue({ ok: true }),
    quickAdjust: vi.fn().mockResolvedValue({ ok: true }),
    ...over,
  }
  render(<PosRegister {...props} />)
  return props
}
const addJumbo1B = () => {
  fireEvent.click(screen.getByRole('button', { name: /Cabello Jumbo Premium/ }))
  fireEvent.click(screen.getByRole('button', { name: 'Color 1B' }))
}

beforeEach(() => usePosSale.getState().clear())

describe('PosRegister', () => {
  it('switching Público → Peinadora recalculates the lines to 15.000', () => {
    setup()
    addJumbo1B()
    expect(screen.getByLabelText('Precio cobrado Cabello Jumbo Premium · 1B')).toHaveValue('18900')
    fireEvent.click(screen.getByRole('radio', { name: 'Peinadora' }))
    expect(screen.getByLabelText('Precio cobrado Cabello Jumbo Premium · 1B')).toHaveValue('15000')
  })

  it('a discount over the cap warns and disables Cobrar for the seller', () => {
    setup()
    addJumbo1B()
    fireEvent.change(screen.getByLabelText('Precio cobrado Cabello Jumbo Premium · 1B'), { target: { value: '14000' } })
    expect(screen.getByText('Descuento máximo 20%')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Cobrar/ })).toBeDisabled()
  })

  it('a Pelo Pesado line uses the 50 g stepper', () => {
    setup()
    fireEvent.click(screen.getByRole('button', { name: /Pelo Pesado/ }))
    const line = screen.getByRole('listitem', { name: 'Pelo Pesado' })
    expect(within(line).getByLabelText('Cantidad')).toHaveTextContent('100 g')
    fireEvent.click(within(line).getByRole('button', { name: 'Sumar uno' }))
    expect(within(line).getByLabelText('Cantidad')).toHaveTextContent('150 g')
    expect(within(line).getByText('$12.000')).toBeInTheDocument()
  })

  it('cash received shows the change', () => {
    setup()
    addJumbo1B()
    fireEvent.click(within(screen.getByRole('listitem', { name: 'Cabello Jumbo Premium · 1B' })).getByRole('button', { name: 'Sumar uno' }))
    fireEvent.change(screen.getByLabelText('Recibido'), { target: { value: '50000' } })
    expect(screen.getByText('Vuelta $12.200')).toBeInTheDocument()
  })

  it('a product without stock shows the spec phrase to the seller', () => {
    setup()
    fireEvent.click(screen.getByRole('button', { name: /Cabello Jumbo Premium/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Color BUG' }))
    expect(screen.getByText('Sin stock en el sistema: pide a la administradora un ajuste')).toBeInTheDocument()
    expect(screen.queryByRole('listitem', { name: 'Cabello Jumbo Premium · BUG' })).toBeNull()
  })

  it('charging shows the receipt with number, total and a WhatsApp link', async () => {
    const p = setup()
    addJumbo1B()
    fireEvent.click(within(screen.getByRole('listitem', { name: 'Cabello Jumbo Premium · 1B' })).getByRole('button', { name: 'Sumar uno' }))
    await act(async () => fireEvent.click(screen.getByRole('button', { name: /Cobrar/ })))
    expect(p.createSale).toHaveBeenCalledWith(expect.objectContaining({ tipo_cliente: 'publico', medio_pago: 'efectivo', items: [{ variant_id: 'v1', cantidad: 2, precio_unitario: 18900 }] }))
    expect(screen.getByText('V1001')).toBeInTheDocument()
    expect(screen.getByText('$37.800')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /WhatsApp/ }).getAttribute('href')).toMatch(/^https:\/\/wa\.me\/\?text=/)
  })

  it('only the admin sees "Por debajo del costo"', () => {
    setup({ rol: 'admin', quick: [jumbo] })
    addJumbo1B()
    fireEvent.change(screen.getByLabelText('Precio cobrado Cabello Jumbo Premium · 1B'), { target: { value: '8000' } })
    expect(screen.getByText('Por debajo del costo')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Cobrar/ })).toBeEnabled()
  })

  it('the seller never sees the cost warning (the field does not even arrive)', () => {
    setup()
    addJumbo1B()
    fireEvent.change(screen.getByLabelText('Precio cobrado Cabello Jumbo Premium · 1B'), { target: { value: '15200' } })
    expect(screen.queryByText('Por debajo del costo')).toBeNull()
  })

  it('the admin can void a sale from today; the seller cannot', async () => {
    const today = [{ id: 's1', numero: 'V1001', hora: '2026-11-29T15:00:00Z', total: 37800, medio_pago: 'efectivo', tipo_cliente: 'publico', vendedora: 'Ana' }]
    const seller = setup({ today })
    expect(screen.getByText('V1001')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Anular V1001' })).toBeNull()
    cleanup()
    const admin = setup({ rol: 'admin', today })
    vi.spyOn(window, 'prompt').mockReturnValueOnce('se equivocó')
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Anular V1001' })))
    expect(admin.voidSale).toHaveBeenCalledWith('s1', 'se equivocó')
    expect(seller.voidSale).not.toHaveBeenCalled()
  })
  it('after a lost connection, a different sale gets a new idempotency key', async () => {
    const createSale = vi.fn().mockRejectedValueOnce(new Error('network'))
    setup({ createSale })
    addJumbo1B()
    await act(async () => fireEvent.click(screen.getByRole('button', { name: /Cobrar/ })))
    expect(screen.getByText(/Sin conexión/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Vaciar' }))
    fireEvent.click(screen.getByRole('button', { name: /Pelo Pesado/ }))
    createSale.mockResolvedValueOnce({ ok: false, error: 'no_open_cash' })
    await act(async () => fireEvent.click(screen.getByRole('button', { name: /Cobrar/ })))
    const keys = createSale.mock.calls.map((c) => c[0].idempotency_key)
    expect(keys).toHaveLength(2)
    expect(keys[0]).not.toBe(keys[1])
  })

  it('retrying the same sale after a lost connection keeps the key (no double charge)', async () => {
    const createSale = vi.fn().mockRejectedValueOnce(new Error('network')).mockResolvedValueOnce({ ok: false, error: 'no_open_cash' })
    setup({ createSale })
    addJumbo1B()
    await act(async () => fireEvent.click(screen.getByRole('button', { name: /Cobrar/ })))
    await act(async () => fireEvent.click(screen.getByRole('button', { name: /Cobrar/ })))
    expect(createSale.mock.calls[0][0].idempotency_key).toBe(createSale.mock.calls[1][0].idempotency_key)
  })
})

describe('NoCash', () => {
  it('asks to open the register', () => {
    render(<NoCash />)
    expect(screen.getByText('Abre la caja para vender')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Abrir caja' })).toHaveAttribute('href', '/pos/caja')
  })
})
