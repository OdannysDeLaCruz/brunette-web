import { act, fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useCart } from '@/lib/cart/store'
import type { CreateOrderInput, CreateOrderResult } from '@/lib/orders/types'
import { CheckoutForm } from './CheckoutForm'

const store = {
  direccion: 'Calle 16 #9-45, Centro, Valledupar',
  horario: 'Lun a Sáb 8:00 a.m. – 7:00 p.m.',
  maps_url: 'https://maps.google.com/?q=Valledupar',
  envio_gratis_modo: 'threshold' as const,
  envio_gratis_desde: 150000,
}

function setup(result: CreateOrderResult = { ok: true, codigo: 'A1001', token: 't'.repeat(32), whatsappUrl: 'https://wa.me/57300?text=x' }) {
  let resolve!: (r: CreateOrderResult) => void
  const submit = vi.fn((_: CreateOrderInput) => new Promise<CreateOrderResult>((r) => (resolve = r)))
  const onSuccess = vi.fn()
  render(<CheckoutForm store={store} submit={submit} onSuccess={onSuccess} />)
  const finish = async () => act(async () => resolve(result))
  return { submit, onSuccess, finish }
}

const fill = () => {
  fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'Laura Pérez' } })
  fireEvent.change(screen.getByLabelText('Celular'), { target: { value: '300 123 4567' } })
}

describe('CheckoutForm', () => {
  beforeEach(() => {
    useCart.getState().clear()
    useCart.getState().addLine({ variantId: 'v1', productId: 'p1', slug: 's', name: 'Jumbo', colorName: '1B', imageUrl: null, unitPrice: 18900, maxQty: 10, backorderDays: null }, 3)
  })

  it('home delivery asks for address and neighborhood and explains the fee', () => {
    setup()
    fireEvent.click(screen.getByRole('radio', { name: /Domicilio en Valledupar/ }))
    expect(screen.getByLabelText('Dirección')).toBeInTheDocument()
    expect(screen.getByLabelText('Barrio')).toBeInTheDocument()
    expect(screen.getByText('El domicilio se cobra aparte según la distancia. Te confirmamos el valor por WhatsApp.')).toBeInTheDocument()
    expect(screen.getByText('Subtotal $56.700 + domicilio')).toBeInTheDocument()
  })

  it('corregimiento asks for municipality and address and explains the quote', () => {
    setup()
    fireEvent.click(screen.getByRole('radio', { name: /corregimiento/i }))
    expect(screen.getByLabelText('Municipio o corregimiento')).toBeInTheDocument()
    expect(screen.getByLabelText('Dirección')).toBeInTheDocument()
    expect(screen.getByText('El envío se cotiza con la transportadora. Te enviamos el valor por WhatsApp antes de confirmar tu pedido.')).toBeInTheDocument()
    expect(screen.getByText('Subtotal $56.700 + envío por cotizar')).toBeInTheDocument()
  })

  it('pickup shows the store address, hours and directions', () => {
    setup()
    fireEvent.click(screen.getByRole('radio', { name: /Recoger en tienda/ }))
    expect(screen.getByText(store.direccion)).toBeInTheDocument()
    expect(screen.getByText(store.horario)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Cómo llegar' })).toHaveAttribute('href', store.maps_url)
    expect(screen.getByText('Total $56.700')).toBeInTheDocument()
  })

  it('keeps the button disabled until data consent is checked', () => {
    setup()
    fireEvent.click(screen.getByRole('radio', { name: /Recoger en tienda/ }))
    fill()
    const btn = screen.getByRole('button', { name: /Pedir por WhatsApp/ })
    expect(btn).toBeDisabled()
    fireEvent.click(screen.getByRole('checkbox', { name: /Autorizo el tratamiento de mis datos/ }))
    expect(btn).toBeEnabled()
  })

  it('on cart problems it fixes the cart and does not open WhatsApp', async () => {
    const { submit, onSuccess, finish } = setup({ ok: false, problems: [{ variantId: 'v1', kind: 'exceeds_stock', maxQty: 2 }] })
    fireEvent.click(screen.getByRole('radio', { name: /Recoger en tienda/ }))
    fill()
    fireEvent.click(screen.getByRole('checkbox', { name: /Autorizo/ }))
    fireEvent.click(screen.getByRole('button', { name: /Pedir por WhatsApp/ }))
    await finish()
    expect(submit).toHaveBeenCalledTimes(1)
    expect(onSuccess).not.toHaveBeenCalled()
    expect(useCart.getState().lines[0].qty).toBe(2)
    expect(screen.getByText(/Actualizamos tu carrito/)).toBeInTheDocument()
  })

  it('reports the correction to the parent even when every line is removed', async () => {
    let resolve!: (r: CreateOrderResult) => void
    const submit = vi.fn(() => new Promise<CreateOrderResult>((r) => (resolve = r)))
    const onNotice = vi.fn()
    render(<CheckoutForm store={store} submit={submit} onSuccess={vi.fn()} onNotice={onNotice} />)
    fireEvent.click(screen.getByRole('radio', { name: /Recoger en tienda/ }))
    fill()
    fireEvent.click(screen.getByRole('checkbox', { name: /Autorizo/ }))
    fireEvent.click(screen.getByRole('button', { name: /Pedir por WhatsApp/ }))
    await act(async () => resolve({ ok: false, problems: [{ variantId: 'v1', kind: 'not_found' }] }))
    expect(useCart.getState().lines).toHaveLength(0)
    expect(onNotice).toHaveBeenCalledWith('Algunos productos de tu carrito ya no están disponibles y los quitamos. Revisa antes de pedir.')
  })

  it('a retry after a lost response reuses the same idempotency key', async () => {
    const submit = vi
      .fn()
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce({ ok: true, codigo: 'A1001', token: 't'.repeat(32), whatsappUrl: 'https://wa.me/57300?text=x' })
    render(<CheckoutForm store={store} submit={submit} onSuccess={vi.fn()} />)
    fireEvent.click(screen.getByRole('radio', { name: /Recoger en tienda/ }))
    fill()
    fireEvent.click(screen.getByRole('checkbox', { name: /Autorizo/ }))
    await act(async () => fireEvent.click(screen.getByRole('button', { name: /Pedir por WhatsApp/ })))
    expect(screen.getByText(/Revisa tu conexión/)).toBeInTheDocument()
    await act(async () => fireEvent.click(screen.getByRole('button', { name: /Pedir por WhatsApp/ })))
    expect(submit).toHaveBeenCalledTimes(2)
    expect(submit.mock.calls[1][0].idempotencyKey).toBe(submit.mock.calls[0][0].idempotencyKey)
  })

  it('shows field errors returned by the server', async () => {
    const { finish } = setup({ ok: false, fieldErrors: { celular: 'Escribe un celular válido de 10 dígitos (ej. 300 123 4567).' } })
    fireEvent.click(screen.getByRole('radio', { name: /Recoger en tienda/ }))
    fill()
    fireEvent.click(screen.getByRole('checkbox', { name: /Autorizo/ }))
    fireEvent.click(screen.getByRole('button', { name: /Pedir por WhatsApp/ }))
    await finish()
    expect(screen.getByText('Escribe un celular válido de 10 dígitos (ej. 300 123 4567).')).toBeInTheDocument()
  })

  it('a double click submits only once, with one idempotency key, and succeeds', async () => {
    const { submit, onSuccess, finish } = setup()
    fireEvent.click(screen.getByRole('radio', { name: /Domicilio en Valledupar/ }))
    fill()
    fireEvent.change(screen.getByLabelText('Dirección'), { target: { value: 'Cra 9 #12-34' } })
    fireEvent.click(screen.getByRole('checkbox', { name: /Autorizo/ }))
    const btn = screen.getByRole('button', { name: /Pedir por WhatsApp/ })
    fireEvent.click(btn)
    fireEvent.click(btn)
    await finish()
    expect(submit).toHaveBeenCalledTimes(1)
    const input = submit.mock.calls[0][0]
    expect(input).toMatchObject({ deliveryType: 'domicilio', nombre: 'Laura Pérez', aceptaDatos: true, lines: [{ variantId: 'v1', qty: 3, expectedUnitPrice: 18900 }] })
    expect(input.idempotencyKey.length).toBeGreaterThanOrEqual(8)
    expect(onSuccess).toHaveBeenCalledWith(expect.objectContaining({ codigo: 'A1001' }))
    expect(useCart.getState().lines).toHaveLength(0)
  })
})
