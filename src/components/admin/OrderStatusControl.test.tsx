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

  it('delivering asks for the payment method first', async () => {
    const change = vi.fn().mockResolvedValue(ok)
    render(<OrderStatusControl estado="confirmado" change={change} />)
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Marcar entregado' })))
    expect(change).not.toHaveBeenCalled()
    expect(screen.getByText('¿Cómo pagó?')).toBeInTheDocument()
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Nequi' })))
    expect(change).toHaveBeenCalledWith('entregado', false, 'nequi')
  })

  it('a shortage on delivery explains what to do', async () => {
    const change = vi.fn().mockResolvedValue({ ok: false, error: 'shortage_on_delivery', shortages: [{ variant_id: 'v', nombre: 'Trenza 1B', pedido: 2, stock: 0 }] })
    render(<OrderStatusControl estado="confirmado" change={change} />)
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Marcar entregado' })))
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Efectivo' })))
    expect(screen.getByText('Falta stock de Trenza 1B: registra la entrada de mercancía o un ajuste')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Confirmar igual' })).toBeNull()
  })
})

