import { act, fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { EntryForm, type EntryOption } from './EntryForm'

const options: EntryOption[] = [
  { variantId: 'v1', label: 'Cabello Jumbo Premium · 1B', unidad: 'unidad', stock: 40, costo: 9000 },
  { variantId: 'v3', label: 'Pelo Pesado · 1B', unidad: 'gramo', stock: 2350, costo: 40.5 },
]

function setup() {
  const save = vi.fn().mockResolvedValue({ ok: true })
  render(<EntryForm options={options} save={save} />)
  return { save }
}

describe('EntryForm', () => {
  it('shows the resulting average cost live for each line', () => {
    setup()
    fireEvent.change(screen.getByLabelText('Producto'), { target: { value: 'v1' } })
    fireEvent.change(screen.getByLabelText('Cantidad'), { target: { value: '10' } })
    fireEvent.change(screen.getByLabelText('Costo unitario'), { target: { value: '10000' } })
    expect(screen.getByText('Costo promedio nuevo: $9.200')).toBeInTheDocument()
    expect(screen.getByText('Hoy: 40 a $9.000')).toBeInTheDocument()
  })

  it('uses grams and cost per gram for products sold by weight', () => {
    setup()
    fireEvent.change(screen.getByLabelText('Producto'), { target: { value: 'v3' } })
    fireEvent.change(screen.getByLabelText('Gramos'), { target: { value: '1000' } })
    fireEvent.change(screen.getByLabelText('Costo por gramo'), { target: { value: '44' } })
    expect(screen.getByText('Costo promedio nuevo: $41,54 por gramo')).toBeInTheDocument()
  })

  it('saves the lines with an idempotency key', async () => {
    const { save } = setup()
    fireEvent.change(screen.getByLabelText('Proveedor'), { target: { value: 'Distribuidora X' } })
    fireEvent.change(screen.getByLabelText('Producto'), { target: { value: 'v1' } })
    fireEvent.change(screen.getByLabelText('Cantidad'), { target: { value: '10' } })
    fireEvent.change(screen.getByLabelText('Costo unitario'), { target: { value: '10000' } })
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Guardar entrada' })))
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({ proveedor: 'Distribuidora X', items: [{ variant_id: 'v1', cantidad: 10, costo_unitario: 10000 }], idempotency_key: expect.any(String) }),
    )
  })

  it('does not save an incomplete line', async () => {
    const { save } = setup()
    fireEvent.change(screen.getByLabelText('Producto'), { target: { value: 'v1' } })
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Guardar entrada' })))
    expect(save).not.toHaveBeenCalled()
    expect(screen.getByText('Completa cantidad y costo en cada línea.')).toBeInTheDocument()
  })
})
