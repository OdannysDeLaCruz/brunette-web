import { act, fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { OrderStatusControl, type StatusResult } from './OrderStatusControl'

const ok: StatusResult = { ok: true, shortages: [] }

describe('OrderStatusControl', () => {
  it('a new order offers Confirmar and Cancelar', () => {
    render(<OrderStatusControl estado="nuevo" change={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'Confirmar' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cancelar pedido' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Marcar entregado' })).toBeNull()
  })

  it('a confirmed order offers Marcar entregado and Cancelar', () => {
    render(<OrderStatusControl estado="confirmado" change={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'Marcar entregado' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cancelar pedido' })).toBeInTheDocument()
  })

  it('a delivered order offers no actions', () => {
    render(<OrderStatusControl estado="entregado" change={vi.fn()} />)
    expect(screen.queryAllByRole('button')).toHaveLength(0)
  })

  it('shows the shortage and lets the admin confirm anyway', async () => {
    const change = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, error: 'shortage', shortages: [{ variant_id: 'v', nombre: 'Jumbo 1B', pedido: 3, stock: 2 }] })
      .mockResolvedValueOnce(ok)
    render(<OrderStatusControl estado="nuevo" change={change} />)
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Confirmar' })))
    expect(screen.getByText('No alcanza el stock: Jumbo 1B (pedido 3, hay 2)')).toBeInTheDocument()
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Confirmar igual' })))
    expect(change).toHaveBeenLastCalledWith('confirmado', true)
  })

  it('asks before cancelling', async () => {
    const change = vi.fn().mockResolvedValue(ok)
    vi.spyOn(window, 'confirm').mockReturnValueOnce(false)
    render(<OrderStatusControl estado="nuevo" change={change} />)
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Cancelar pedido' })))
    expect(change).not.toHaveBeenCalled()
  })
})
