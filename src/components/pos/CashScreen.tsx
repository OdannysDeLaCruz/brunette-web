'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { closeCash, openCash, withdrawCash } from '@/app/pos/actions'
import { parseAmount } from '@/lib/csv/entries'
import { formatCOP } from '@/lib/domain/money'
import { differenceText, type CashSummary } from '@/lib/pos/cash'
import { CloseCash } from './CloseCash'

const hour = (iso: string) => new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', hour: 'numeric', minute: '2-digit' }).format(new Date(iso))
const amount = (s: string) => {
  const n = parseAmount(s)
  return n === null || !Number.isInteger(n) || n < 0 ? null : n
}

export function CashScreen({ summary }: { summary: CashSummary | null }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [base, setBase] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [closed, setClosed] = useState<number | null>(null)
  const [tipo, setTipo] = useState<'gasto' | 'retiro'>('gasto')
  const [monto, setMonto] = useState('')
  const [motivo, setMotivo] = useState('')
  const [msg, setMsg] = useState<string | null>(null)

  if (closed !== null)
    return (
      <div className="space-y-4 rounded-2xl bg-suave p-6 text-center">
        <p className="text-xl font-bold">Caja cerrada</p>
        <p className="text-lg">{differenceText(closed, formatCOP)}</p>
        <Link href="/pos/caja" onClick={() => setClosed(null)} className="inline-block rounded-xl bg-tinta px-5 py-3 font-semibold text-white">
          Listo
        </Link>
      </div>
    )

  if (!summary)
    return (
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          const n = amount(base)
          if (n === null) return setError('Escribe la base en efectivo (puede ser 0).')
          start(async () => {
            const r = await openCash(n)
            if (!r.ok) return setError(r.error)
            setError(null)
            router.push('/pos')
            router.refresh()
          })
        }}
      >
        <h1 className="text-2xl font-black">Abrir caja</h1>
        <label className="block text-sm font-medium">
          Base en efectivo
          <input inputMode="numeric" value={base} onChange={(e) => setBase(e.target.value)} className="mt-1 h-14 w-full rounded-xl border border-black/15 px-4 text-2xl font-bold" placeholder="$0" />
        </label>
        {error && <p className="text-sm font-medium text-rojo">{error}</p>}
        <button disabled={pending} className="h-14 w-full rounded-2xl bg-tinta text-lg font-bold text-white disabled:opacity-50">
          Abrir caja
        </button>
      </form>
    )

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black">Caja del día</h1>
        <p className="text-sm text-gris">
          Abierta por {summary.abierta_por} desde las {hour(summary.abierta_at)}
        </p>
      </div>
      <div className="grid grid-cols-3 gap-2 text-center text-sm">
        {(['efectivo', 'nequi', 'daviplata'] as const).map((m) => (
          <div key={m} className="rounded-xl bg-suave p-3">
            <p className="capitalize text-gris">{m}</p>
            <p className="font-bold">{formatCOP(summary.ventas[m])}</p>
          </div>
        ))}
      </div>

      <form
        className="space-y-3 rounded-2xl border border-black/10 p-4"
        onSubmit={(e) => {
          e.preventDefault()
          const n = amount(monto)
          if (!n) return setMsg('Escribe el monto.')
          if (!motivo.trim()) return setMsg('Escribe el motivo.')
          start(async () => {
            const r = await withdrawCash(tipo, n, motivo)
            if (!r.ok) return setMsg(r.error)
            setMonto('')
            setMotivo('')
            setMsg(tipo === 'gasto' ? 'Gasto registrado.' : 'Retiro registrado.')
            router.refresh()
          })
        }}
      >
        <p className="font-semibold">Sacar efectivo</p>
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Tipo de salida">
          {(['gasto', 'retiro'] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={tipo === t}
              onClick={() => setTipo(t)}
              className={`h-11 rounded-xl text-sm font-semibold ${tipo === t ? 'bg-tinta text-white' : 'bg-suave'}`}
            >
              {t === 'gasto' ? 'Gasto (domicilio, compras…)' : 'Retiro (para consignar)'}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-[1fr_2fr] gap-2">
          <input inputMode="numeric" aria-label="Monto" value={monto} onChange={(e) => setMonto(e.target.value)} placeholder="$ Monto" className="h-11 min-w-0 rounded-xl border border-black/15 px-3" />
          <input aria-label="Motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Motivo" className="h-11 min-w-0 rounded-xl border border-black/15 px-3" />
        </div>
        {msg && <p className="text-sm text-gris">{msg}</p>}
        <button disabled={pending} className="h-11 w-full rounded-xl border border-black/15 font-semibold disabled:opacity-50">
          Registrar salida
        </button>
      </form>

      <div className="space-y-3">
        <h2 className="text-lg font-bold">Cerrar caja</h2>
        <CloseCash
          summary={summary}
          close={async (i) => {
            const r = await closeCash(i)
            if (r.ok) {
              setClosed(r.diferencia ?? 0)
              router.refresh()
            }
            return r
          }}
        />
      </div>
    </div>
  )
}
