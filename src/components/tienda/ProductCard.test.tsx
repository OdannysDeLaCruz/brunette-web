import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { useCart } from '@/lib/cart/store'
import type { ProductSummary } from '@/lib/catalog/types'
import { ProductCard } from './ProductCard'

const variant = (over: Partial<ProductSummary['variants'][number]> = {}): ProductSummary['variants'][number] => ({
  id: 'v1',
  label: '1B',
  colorName: 'Negro natural',
  swatchHex: '#1b1512',
  familia: 'Negro',
  stock: 10,
  dias_entrega: null,
  finalPrice: 18900,
  ...over,
})

const summary = (over: Partial<ProductSummary> = {}): ProductSummary => ({
  id: 'p1',
  slug: 'cabello-jumbo-premium',
  name: 'Cabello Jumbo Premium',
  categoryName: 'Trenzas',
  categorySlug: 'trenzas',
  imageUrl: null,
  nuevo: false,
  price: { final: 18900, original: 18900, pct: 0, desde: false },
  variants: [variant()],
  ...over,
})

describe('ProductCard', () => {
  beforeEach(() => useCart.getState().clear())

  it('shows discounted price, struck original and a sticker', () => {
    render(<ProductCard p={summary({ price: { final: 20800, original: 24500, pct: 15, desde: false } })} />)
    expect(screen.getByText('$20.800')).toBeInTheDocument()
    expect(screen.getByText('$24.500').tagName).toBe('S')
    expect(screen.getByText('-15%')).toBeInTheDocument()
  })

  it('shows "desde" when variants have different prices', () => {
    render(<ProductCard p={summary({ price: { final: 18900, original: 18900, pct: 0, desde: true } })} />)
    expect(screen.getByText('desde $18.900')).toBeInTheDocument()
  })

  it('renders a placeholder when there is no image', () => {
    const { container } = render(<ProductCard p={summary()} />)
    expect(container.querySelector('img')).toBeNull()
    expect(screen.getByTestId('product-placeholder')).toBeInTheDocument()
  })

  it('"+" adds a single-variant product to the cart', () => {
    render(<ProductCard p={summary()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Agregar Cabello Jumbo Premium al carrito' }))
    expect(useCart.getState().lines[0]).toMatchObject({ variantId: 'v1', qty: 1, unitPrice: 18900, maxQty: 10, colorName: '1B' })
  })

  it('"+" links to the detail when there are several variants', () => {
    render(<ProductCard p={summary({ variants: [variant(), variant({ id: 'v2', label: '27' })] })} />)
    expect(screen.queryByRole('button', { name: /Agregar/ })).toBeNull()
    expect(screen.getByRole('link', { name: 'Elegir color de Cabello Jumbo Premium' })).toHaveAttribute('href', '/producto/cabello-jumbo-premium')
  })

  it('sold-out single variant cannot be added', () => {
    render(<ProductCard p={summary({ variants: [variant({ stock: 0 })] })} />)
    expect(screen.getByText('Agotado')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Agregar/ })).toBeNull()
  })
})
