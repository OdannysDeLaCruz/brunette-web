import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useCart } from '@/lib/cart/store'
import type { ProductSummary } from '@/lib/catalog/types'
import { QuickAdd } from './QuickAdd'
import { Toaster, showToast } from './Toaster'

const p: ProductSummary = {
  id: 'p1',
  slug: 'gel-edge-control',
  name: 'Gel Edge Control',
  categoryName: 'Cuidado',
  categorySlug: 'cuidado',
  imageUrl: null,
  nuevo: false,
  price: { final: 15900, original: 15900, pct: 0, desde: false },
  variants: [{ id: 'v1', label: null, colorName: null, swatchHex: null, familia: null, stock: 1, dias_entrega: null, finalPrice: 15900 }],
}

describe('Toaster', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    useCart.getState().clear()
  })
  afterEach(() => vi.useRealTimers())

  it('shows a message with a link to the cart and hides it after a few seconds', () => {
    render(<Toaster />)
    act(() => showToast({ title: 'Agregado al carrito', detail: 'Gel Edge Control', cartLink: true }))
    expect(screen.getByRole('status')).toHaveTextContent('Agregado al carrito')
    expect(screen.getByRole('link', { name: 'Ver carrito' })).toHaveAttribute('href', '/carrito')
    act(() => vi.advanceTimersByTime(3500))
    expect(screen.queryByText('Agregado al carrito')).toBeNull()
  })

  it('the card "+" button announces the product was added', () => {
    render(
      <>
        <Toaster />
        <QuickAdd p={p} />
      </>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Agregar Gel Edge Control al carrito' }))
    expect(screen.getByRole('status')).toHaveTextContent('Agregado al carrito')
    expect(screen.getByRole('status')).toHaveTextContent('Gel Edge Control')
  })

  it('the card "+" warns when the whole stock is already in the cart', () => {
    render(
      <>
        <Toaster />
        <QuickAdd p={p} />
      </>,
    )
    const btn = screen.getByRole('button', { name: 'Agregar Gel Edge Control al carrito' })
    fireEvent.click(btn)
    fireEvent.click(btn)
    expect(screen.getByRole('status')).toHaveTextContent('Ya tienes todo el stock disponible en tu carrito')
  })
})
