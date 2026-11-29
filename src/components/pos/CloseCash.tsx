'use client'

import { useState } from 'react'
import { parseAmount } from '@/lib/csv/entries'
import { formatCOP } from '@/lib/domain/money'
import { differenceText, type CashSummary, type CloseInput } from '@/lib/pos/cash'

const money = (s: string) => {
  const n = parseAmount(s)
  return n === null || n < 0 || !Number.isInteger(n) ? null : n
}

/** Cierre de caja: muestra lo esperado y la diferencia en vivo mientras se digita lo contado. */
export function CloseCash({ summary, close }: { summary: CashSummary; close: (i: CloseInput) => Promise<{ ok: boolean; error?: string }> }) {
  const [efectivo, setEfectivo] = useState('')
  const [nequi, setNequi] = useState('')
  const [daviplata, setDaviplata] = useState('')
  const [nota, setNota] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const contado = money(efectivo)
  const diff = contado === null ? null : contado - summary.efectivo_esperado

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (contado === null) return setError('Escribe el efectivo que contaste.')
    setError(null)
    setBusy(true)
    const r = await close({ efectivo: contado, nequi: money(nequi), daviplata: money(daviplata), nota })
    setBusy(false)
    if (!r.ok) setError(r.error ?? 'No se pudo cerrar la caja.')
  }

  const row = (label: string, value: number, strong = false) => (
    <div className={`flex justify-between py-1 ${strong ? 'text-base font-bold' : ''}`}>
      <span>{label}</span>
      <span>{formatCOP(value)}</span>
    </div>
  )

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="rounded-2xl bg-suave p-4 text-sm">
        {row('Base inicial', summary.base)}
        {row('Ventas en efectivo', summary.ventas.efectivo)}
        {summary.salidas.gasto > 0 && row('Gastos', -summary.salidas.gasto)}
        {summary.salidas.retiro > 0 && row('Retiros', -summary.salidas.retiro)}
        <div className="mt-1 border-t border-black/10 pt-1">{row('Efectivo esperado', summary.efectivo_esperado, true)}</div>
        <div className="mt-2 flex justify-between text-xs text-gris">
          <span>Nequi esperado {formatCOP(summary.ventas.nequi)}</span>
          <span>Daviplata esperado {formatCOP(summary.ventas.daviplata)}</span>
        </div>
      </div>
      <label className="block text-sm font-medium">
        Efectivo contado
        <input
          inputMode="numeric"
          value={efectivo}
          onChange={(e) => setEfectivo(e.target.value)}
          className="mt-1 h-14 w-full rounded-xl border border-black/15 px-4 text-2xl font-bold"
          placeholder="$0"
        />
      </label>
      {diff !== null && (
        <p className={`rounded-xl p-3 text-center text-lg font-bold ${diff === 0 ? 'bg-menta text-green-800' : diff < 0 ? 'bg-red-50 text-rojo' : 'bg-amarillo text-tinta'}`}>
          {differenceText(diff, formatCOP)}
        </p>
      )}
      <div className="grid grid-cols-2 gap-3">
        <label className="block text-sm font-medium">
          Nequi (opcional)
          <input inputMode="numeric" value={nequi} onChange={(e) => setNequi(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-black/15 px-3" />
        </label>
        <label className="block text-sm font-medium">
          Daviplata (opcional)
          <input inputMode="numeric" value={daviplata} onChange={(e) => setDaviplata(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-black/15 px-3" />
        </label>
      </div>
      <label className="block text-sm font-medium">
        Nota
        <input value={nota} onChange={(e) => setNota(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-black/15 px-3" placeholder="Opcional" />
      </label>
      {error && <p className="text-sm font-medium text-rojo">{error}</p>}
      <button disabled={busy} className="h-14 w-full rounded-2xl bg-tinta text-lg font-bold text-white disabled:opacity-50">
        {busy ? 'Cerrando…' : 'Cerrar caja'}
      </button>
    </form>
  )
}
