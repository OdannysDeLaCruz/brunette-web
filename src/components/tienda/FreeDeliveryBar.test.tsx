import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { useCart } from '@/lib/cart/store'
import { FreeDeliveryBar } from './FreeDeliveryBar'

const setSubtotal = (amount: number) =>
  useCart.setState({
    lines: amount
      ? [{ variantId: 'v', productId: 'p', slug: 's', name: 'n', colorName: null, imageUrl: null, unitPrice: amount, qty: 1, maxQty: null, backorderDays: null }]
      : [],
  })

describe('FreeDeliveryBar', () => {
  beforeEach(() => setSubtotal(0))

  it('shows how much is missing and the progress in threshold mode', () => {
    setSubtotal(130000)
    render(<FreeDeliveryBar settings={{ mode: 'threshold', threshold: 150000 }} />)
    expect(screen.getByText('🛵 Te faltan $20.000 para domicilio gratis')).toBeInTheDocument()
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '87')
  })

  it('celebrates when the threshold is reached', () => {
    setSubtotal(150000)
    render(<FreeDeliveryBar settings={{ mode: 'threshold', threshold: 150000 }} />)
    expect(screen.getByText('¡Tu domicilio es gratis!')).toBeInTheDocument()
  })

  it('shows a fixed notice without progress in always mode', () => {
    render(<FreeDeliveryBar settings={{ mode: 'always', threshold: null }} />)
    expect(screen.getByText('Domicilio gratis en Valledupar')).toBeInTheDocument()
    expect(screen.queryByRole('progressbar')).toBeNull()
  })

  it('renders nothing when off', () => {
    const { container } = render(<FreeDeliveryBar settings={{ mode: 'off', threshold: null }} />)
    expect(container).toBeEmptyDOMElement()
  })
})
