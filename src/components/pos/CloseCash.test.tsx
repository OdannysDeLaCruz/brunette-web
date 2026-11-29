import { act, fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { CloseCash } from './CloseCash'
import type { CashSummary } from '@/lib/pos/cash'

const summary: CashSummary = {
  id: 'c1',
  abierta_por: 'Vendedora Test',
  abierta_at: '2026-11-29T13:00:00Z',
  base: 50000,
  ventas: { efectivo: 37800, nequi: 20000, daviplata: 0 },
  salidas: { gasto: 0, retiro: 0 },
  efectivo_esperado: 87800,
}

describe('CloseCash', () => {
  it('shows the expected cash and the live difference', () => {
    render(<CloseCash summary={summary} close={vi.fn()} />)
    expect(screen.getByText('$87.800')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Efectivo contado'), { target: { value: '85800' } })
    expect(screen.getByText('Faltan $2.000')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Efectivo contado'), { target: { value: '87800' } })
    expect(screen.getByText('Cuadra exacto')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Efectivo contado'), { target: { value: '88000' } })
    expect(screen.getByText('Sobran $200')).toBeInTheDocument()
  })

  it('requires the counted cash before closing', async () => {
    const close = vi.fn().mockResolvedValue({ ok: true })
    render(<CloseCash summary={summary} close={close} />)
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Cerrar caja' })))
    expect(close).not.toHaveBeenCalled()
    fireEvent.change(screen.getByLabelText('Efectivo contado'), { target: { value: '87.800' } })
    fireEvent.change(screen.getByLabelText('Nequi (opcional)'), { target: { value: '20000' } })
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Cerrar caja' })))
    expect(close).toHaveBeenCalledWith({ efectivo: 87800, nequi: 20000, daviplata: null, nota: '' })
  })
})
