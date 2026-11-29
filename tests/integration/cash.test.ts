import { beforeEach, describe, expect, it } from 'vitest'
import { adminClient, closeAnyOpenCash, sellerClient } from './helpers'

beforeEach(closeAnyOpenCash)

describe('cash register', () => {
  it('opens with a float; a second open fails with already_open', async () => {
    const s = await sellerClient()
    const { data: id, error } = await s.rpc('cash_open', { p_base: 50000 })
    expect(error).toBeNull()
    expect(typeof id).toBe('string')
    const { data: sum } = await s.rpc('cash_summary')
    expect(sum).toMatchObject({ id, base: 50000, efectivo_esperado: 50000, abierta_por: 'Vendedora Test', ventas: { efectivo: 0, nequi: 0, daviplata: 0 } })
    const again = await s.rpc('cash_open', { p_base: 10000 })
    expect(again.error?.message).toMatch(/already_open/)
  })

  it('an expense lowers the expected cash; closing stores the difference', async () => {
    const s = await sellerClient()
    await s.rpc('cash_open', { p_base: 50000 })
    expect((await s.rpc('cash_withdraw', { p_tipo: 'gasto', p_monto: 10000, p_motivo: 'almuerzo domiciliario' })).error).toBeNull()
    const { data: sum } = await s.rpc('cash_summary')
    expect(sum).toMatchObject({ efectivo_esperado: 40000, salidas: { gasto: 10000, retiro: 0 } })
    const { data: closed, error } = await s.rpc('cash_close', { p_efectivo_contado: 38000, p_nequi: null, p_daviplata: null, p_nota: 'faltó' })
    expect(error).toBeNull()
    expect(closed).toMatchObject({ efectivo_esperado: 40000, diferencia: -2000 })
    expect((await s.rpc('cash_summary')).data).toBeNull()
  })

  it('withdrawals need an open register, a positive amount and a reason', async () => {
    const s = await sellerClient()
    expect((await s.rpc('cash_withdraw', { p_tipo: 'retiro', p_monto: 1000, p_motivo: 'consignar' })).error?.message).toMatch(/no_open_cash/)
    await s.rpc('cash_open', { p_base: 0 })
    expect((await s.rpc('cash_withdraw', { p_tipo: 'retiro', p_monto: 0, p_motivo: 'x' })).error).not.toBeNull()
    expect((await s.rpc('cash_withdraw', { p_tipo: 'retiro', p_monto: 100, p_motivo: ' ' })).error).not.toBeNull()
    expect((await s.rpc('cash_withdraw', { p_tipo: 'otro', p_monto: 100, p_motivo: 'x' })).error).not.toBeNull()
  })

  it('closing without an open register fails', async () => {
    const s = await sellerClient()
    const r = await s.rpc('cash_close', { p_efectivo_contado: 0, p_nequi: null, p_daviplata: null, p_nota: '' })
    expect(r.error?.message).toMatch(/no_open_cash/)
  })

  it('only the admin corrects a closed register, and it is recorded', async () => {
    const s = await sellerClient()
    const id = (await s.rpc('cash_open', { p_base: 20000 })).data as string
    await s.rpc('cash_close', { p_efectivo_contado: 19000, p_nequi: null, p_daviplata: null, p_nota: '' })
    expect((await s.rpc('cash_correct', { p_session: id, p_efectivo_contado: 20000, p_nota: 'contaron mal' })).error).not.toBeNull()
    const a = await adminClient()
    expect((await a.rpc('cash_correct', { p_session: id, p_efectivo_contado: 20000, p_nota: 'contaron mal' })).error).toBeNull()
    const { data } = await a.from('cash_sessions').select('efectivo_contado, diferencia, corregida_por, corregida_at, nota').eq('id', id).single()
    expect(data).toMatchObject({ efectivo_contado: 20000, diferencia: 0, corregida_por: a.userId, nota: 'contaron mal' })
    expect(data!.corregida_at).not.toBeNull()
  })

  it('sellers cannot read cash tables directly', async () => {
    const s = await sellerClient()
    await s.rpc('cash_open', { p_base: 1000 })
    expect((await s.from('cash_sessions').select('*')).data ?? []).toEqual([])
  })
})
