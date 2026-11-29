import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { useCart } from '@/lib/cart/store'
import type { ProductDetailData } from '@/lib/catalog/types'
import { ProductDetail } from './ProductDetail'

type V = ProductDetailData['variants'][number]
const v = (over: Partial<V>): V => ({
  id: 'v1',
  label: '1B',
  colorName: 'Negro natural',
  swatchHex: '#1b1512',
  stock: 40,
  dias_entrega: null,
  finalPrice: 18900,
  originalPrice: 18900,
  images: [],
  ...over,
})

const product = (over: Partial<ProductDetailData> = {}): ProductDetailData => ({
  id: 'p1',
  slug: 'cabello-jumbo-premium',
  name: 'Cabello Jumbo Premium',
  categoryName: 'Trenzas',
  categorySlug: 'trenzas',
  descripcion: 'Fibra suave al tacto, sin picor y fácil de trenzar. Ideal para box braids, knotless y twists. Resistente al agua caliente para sellar puntas. Rinde 2 paquetes por cabeza.',
  peso_g: 165,
  pct: 0,
  hasColors: true,
  images: ['https://example.com/general.jpg'],
  variants: [
    v({ images: ['https://example.com/1b.jpg'] }),
    v({ id: 'v2', label: '27', colorName: 'Miel', swatchHex: '#c27f3d', stock: 2, finalPrice: 22000, originalPrice: 22000, images: ['https://example.com/27.jpg'] }),
    v({ id: 'v3', label: 'BUG', colorName: 'Borgoña', stock: 0, dias_entrega: 5 }),
    v({ id: 'v4', label: '1', colorName: 'Negro', stock: 0 }),
  ],
  ...over,
})

const gallerySrcs = () => within(screen.getByTestId('gallery')).queryAllByRole('img').map((i) => i.getAttribute('src') ?? '')

describe('ProductDetail', () => {
  beforeEach(() => useCart.getState().clear())

  it('selecting a color switches gallery, availability and price', () => {
    render(<ProductDetail p={product()} />)
    expect(gallerySrcs().some((s) => s.includes('1b.jpg'))).toBe(true)
    fireEvent.click(screen.getByRole('radio', { name: /27/ }))
    expect(gallerySrcs().some((s) => s.includes('27.jpg'))).toBe(true)
    expect(screen.getByText('Disponible hoy · quedan 2')).toBeInTheDocument()
    expect(screen.getAllByText('$22.000').length).toBeGreaterThan(0)
  })

  it('caps the stepper at stock and says how many are left', () => {
    render(<ProductDetail p={product()} />)
    fireEvent.click(screen.getByRole('radio', { name: /27/ }))
    const plus = screen.getByRole('button', { name: 'Sumar uno' })
    fireEvent.click(plus)
    fireEvent.click(plus)
    expect(screen.getByLabelText('Cantidad')).toHaveTextContent('2')
    expect(plus).toBeDisabled()
    expect(screen.getByText('Solo quedan 2')).toBeInTheDocument()
  })

  it('sold-out color is struck and disables "Agregar +"', () => {
    render(<ProductDetail p={product()} />)
    const sold = screen.getByRole('radio', { name: /^1 / })
    expect(sold).toHaveClass('line-through')
    fireEvent.click(sold)
    expect(screen.getByRole('button', { name: /Agregar/ })).toBeDisabled()
    expect(screen.getByText('Agotado')).toBeInTheDocument()
  })

  it('backorder color shows lead days and can be added', () => {
    render(<ProductDetail p={product()} />)
    fireEvent.click(screen.getByRole('radio', { name: /BUG/ }))
    expect(screen.getByText('Llega en 5 días')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Agregar/ }))
    expect(useCart.getState().lines[0]).toMatchObject({ variantId: 'v3', maxQty: null, backorderDays: 5 })
  })

  it('adds the selected color and quantity to the cart', () => {
    render(<ProductDetail p={product()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Sumar uno' }))
    fireEvent.click(screen.getByRole('button', { name: /Agregar/ }))
    expect(useCart.getState().lines[0]).toMatchObject({ variantId: 'v1', qty: 2, unitPrice: 18900, colorName: '1B', maxQty: 40 })
  })

  it('hides the color picker for single-variant products', () => {
    render(<ProductDetail p={product({ hasColors: false, variants: [v({ label: null, colorName: null })] })} />)
    expect(screen.queryByRole('radiogroup')).toBeNull()
  })

  it('puts the long description behind "Ver más"', () => {
    render(<ProductDetail p={product()} />)
    expect(screen.queryByText(/Rinde 2 paquetes por cabeza/)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Ver más' }))
    expect(screen.getByText(/Rinde 2 paquetes por cabeza/)).toBeInTheDocument()
  })

  it('shows the trust line', () => {
    render(<ProductDetail p={product()} />)
    expect(screen.getByText('Domicilio en Valledupar · Recoge en tienda · Envíos a corregimientos')).toBeInTheDocument()
  })

  describe('sold by weight', () => {
    const pelo = () =>
      product({ name: 'Pelo Pesado', unit: 'gramo', min: 100, step: 50, variants: [v({ finalPrice: 80, originalPrice: 80, stock: 2350 })] })

    it('starts at 100 g, moves in 50 g steps and updates the price live', () => {
      render(<ProductDetail p={pelo()} />)
      expect(screen.getByLabelText('Cantidad')).toHaveTextContent('100 g')
      expect(screen.getByRole('button', { name: /Agregar · \$8\.000/ })).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Sumar uno' }))
      expect(screen.getByLabelText('Cantidad')).toHaveTextContent('150 g')
      expect(screen.getByRole('button', { name: /Agregar · \$12\.000/ })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Restar uno' })).toBeEnabled()
      fireEvent.click(screen.getByRole('button', { name: 'Restar uno' }))
      expect(screen.getByRole('button', { name: 'Restar uno' })).toBeDisabled()
    })

    it('shows the price per gram and the stock in grams', () => {
      render(<ProductDetail p={pelo()} />)
      expect(screen.getByText('$80 / g')).toBeInTheDocument()
      expect(screen.getByText(/2\.350 g disponibles/)).toBeInTheDocument()
    })

    it('adds grams to the cart', () => {
      render(<ProductDetail p={pelo()} />)
      fireEvent.click(screen.getByRole('button', { name: 'Sumar uno' }))
      fireEvent.click(screen.getByRole('button', { name: /Agregar/ }))
      expect(useCart.getState().lines[0]).toMatchObject({ qty: 150, unit: 'gramo', min: 100, step: 50, unitPrice: 80 })
    })
  })

  it('shows struck original price and discount sticker', () => {
    render(<ProductDetail p={product({ pct: 15, variants: [v({ finalPrice: 20800, originalPrice: 24500 })] })} />)
    expect(screen.getByText('$24.500').tagName).toBe('S')
    expect(screen.getByText('-15%')).toBeInTheDocument()
  })
})
