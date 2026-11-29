import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Sticker } from './Sticker'

describe('Sticker', () => {
  it('renders its text', () => {
    render(<Sticker tone="amarillo">-15%</Sticker>)
    expect(screen.getByText('-15%')).toBeInTheDocument()
  })
  it('applies the given rotation', () => {
    render(<Sticker tone="fucsia" rotate={-4}>¡Nuevo!</Sticker>)
    expect(screen.getByText('¡Nuevo!')).toHaveStyle({ transform: 'rotate(-4deg)' })
  })
})
