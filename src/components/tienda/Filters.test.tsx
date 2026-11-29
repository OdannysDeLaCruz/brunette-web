import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const push = vi.fn()
let params = new URLSearchParams('q=jumbo')
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
  usePathname: () => '/buscar',
  useSearchParams: () => params,
}))

const { Filters } = await import('./Filters')

describe('Filters', () => {
  beforeEach(() => {
    push.mockReset()
    params = new URLSearchParams('q=jumbo')
  })

  it('hides the family chips when results have no families', () => {
    render(<Filters familias={[]} />)
    expect(screen.queryByRole('group', { name: 'Color' })).toBeNull()
  })

  it('shows family chips when results have families', () => {
    render(<Filters familias={['Negro', 'Rubio']} />)
    expect(screen.getByRole('group', { name: 'Color' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Rubio' }))
    expect(push).toHaveBeenCalledWith('/buscar?q=jumbo&familia=Rubio', { scroll: false })
  })

  it('"Disponible hoy" writes hoy=1 and keeps the query', () => {
    render(<Filters familias={[]} />)
    fireEvent.click(screen.getByRole('button', { name: 'Disponible hoy' }))
    expect(push).toHaveBeenCalledWith('/buscar?q=jumbo&hoy=1', { scroll: false })
  })

  it('toggling an active filter removes it', () => {
    params = new URLSearchParams('q=jumbo&descuento=1')
    render(<Filters familias={[]} />)
    const btn = screen.getByRole('button', { name: 'En descuento' })
    expect(btn).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(btn)
    expect(push).toHaveBeenCalledWith('/buscar?q=jumbo', { scroll: false })
  })

  it('changing the order writes orden', () => {
    render(<Filters familias={[]} />)
    fireEvent.change(screen.getByLabelText('Ordenar'), { target: { value: 'precio_asc' } })
    expect(push).toHaveBeenCalledWith('/buscar?q=jumbo&orden=precio_asc', { scroll: false })
  })
})
