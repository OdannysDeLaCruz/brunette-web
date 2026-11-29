import type { SupabaseClient } from '@supabase/supabase-js'

export type PaymentMethod = 'efectivo' | 'nequi' | 'daviplata'
export const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'efectivo', label: 'Efectivo' },
  { value: 'nequi', label: 'Nequi' },
  { value: 'daviplata', label: 'Daviplata' },
]

/** Resumen de una caja, tal como lo devuelve cash_summary (sin costos). */
export type CashSummary = {
  id: string
  abierta_por: string | null
  abierta_at: string
  base: number
  ventas: Record<PaymentMethod, number>
  salidas: { gasto: number; retiro: number }
  efectivo_esperado: number
}

export type CloseInput = { efectivo: number; nequi: number | null; daviplata: number | null; nota: string }

export async function fetchCashSummary(client: SupabaseClient, sessionId?: string): Promise<CashSummary | null> {
  const { data, error } = await client.rpc('cash_summary', sessionId ? { p_session: sessionId } : {})
  if (error) throw error
  return (data as CashSummary | null) ?? null
}

export const CASH_ERRORS: Record<string, string> = {
  already_open: 'Ya hay una caja abierta.',
  no_open_cash: 'No hay caja abierta.',
  invalid_amount: 'El monto no es válido.',
  reason_required: 'Escribe el motivo.',
  invalid_type: 'Tipo de salida no válido.',
  not_closed: 'Esa caja no está cerrada.',
  forbidden: 'No tienes permiso.',
}

/** Traduce el error de una función de caja a un mensaje para la pantalla. */
export function cashError(e: { message?: string } | null): string {
  const m = e?.message ?? ''
  const key = Object.keys(CASH_ERRORS).find((k) => m.includes(k))
  return key ? CASH_ERRORS[key] : 'No se pudo completar. Intenta de nuevo.'
}

/** Diferencia entre lo contado y lo esperado, en palabras. */
export function differenceText(diff: number, fmt: (n: number) => string): string {
  if (diff === 0) return 'Cuadra exacto'
  return diff < 0 ? `Faltan ${fmt(-diff)}` : `Sobran ${fmt(diff)}`
}
