import { act, fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { StoreSettingsInput } from '@/lib/admin/settings'
import { SettingsForm } from './SettingsForm'

const initial: StoreSettingsInput = {
  nombre_tienda: 'Tu Marca',
  whatsapp: '3001234567',
  direccion: 'Calle 16 #9-45',
  horario: 'Lun a Sáb',
  maps_url: '',
  instagram: '',
  facebook: '',
  tiktok: '',
  razon_social: '',
  nit: '',
  msg_mayoristas: 'Hola',
  politica_datos: '',
  envio_gratis_modo: 'off',
  envio_gratis_desde: null,
  tope_descuento_vendedor: 20,
  familias: ['Negro', 'Rubio'],
}

function setup() {
  const save = vi.fn().mockResolvedValue({ ok: true })
  render(<SettingsForm initial={initial} save={save} />)
  return { save }
}

describe('SettingsForm', () => {
  it('threshold mode without an amount shows an error and does not save', async () => {
    const { save } = setup()
    fireEvent.click(screen.getByRole('radio', { name: /Gratis desde un monto/ }))
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Guardar ajustes' })))
    expect(screen.getByText('Escribe desde qué monto el domicilio es gratis.')).toBeInTheDocument()
    expect(save).not.toHaveBeenCalled()
  })

  it('always mode hides the amount field', () => {
    setup()
    fireEvent.click(screen.getByRole('radio', { name: /Gratis desde un monto/ }))
    expect(screen.getByLabelText('Gratis desde (COP)')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('radio', { name: /Siempre gratis/ }))
    expect(screen.queryByLabelText('Gratis desde (COP)')).toBeNull()
  })

  it('an invalid WhatsApp shows an error', async () => {
    const { save } = setup()
    fireEvent.change(screen.getByLabelText('WhatsApp de la tienda'), { target: { value: '12345' } })
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Guardar ajustes' })))
    expect(screen.getByText('Escribe un celular colombiano de 10 dígitos.')).toBeInTheDocument()
    expect(save).not.toHaveBeenCalled()
  })

  it('saves a normalized WhatsApp and the threshold', async () => {
    const { save } = setup()
    fireEvent.change(screen.getByLabelText('WhatsApp de la tienda'), { target: { value: '+57 310 555 1234' } })
    fireEvent.click(screen.getByRole('radio', { name: /Gratis desde un monto/ }))
    fireEvent.change(screen.getByLabelText('Gratis desde (COP)'), { target: { value: '150000' } })
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Guardar ajustes' })))
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ whatsapp: '3105551234', envio_gratis_modo: 'threshold', envio_gratis_desde: 150000 }))
  })

  it('the seller discount cap must be between 0 and 90', async () => {
    const { save } = setup()
    fireEvent.change(screen.getByLabelText('Tope de descuento para vendedoras (%)'), { target: { value: '95' } })
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Guardar ajustes' })))
    expect(screen.getByText('El tope debe estar entre 0 y 90%.')).toBeInTheDocument()
    expect(save).not.toHaveBeenCalled()
    fireEvent.change(screen.getByLabelText('Tope de descuento para vendedoras (%)'), { target: { value: '15' } })
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Guardar ajustes' })))
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ tope_descuento_vendedor: 15 }))
  })
})

