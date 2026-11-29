'use client'

import { useRouter } from 'next/navigation'
import { useTransition } from 'react'
import { correctCash } from '@/app/admin/(protegido)/caja/actions'

/** El admin corrige lo contado en un cierre; queda registrado quién y cuándo. */
export function CorrectCash({ sessionId, contado }: { sessionId: string; contado: number | null }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  return (
    <button
      disabled={pending}
      className="text-xs font-semibold text-neutral-500 underline"
      onClick={() => {
        const v = window.prompt('Efectivo contado corregido', String(contado ?? ''))
        if (v === null) return
        const n = Number(v.replace(/[$.\s]/g, ''))
        if (!Number.isInteger(n) || n < 0) return window.alert('Escribe un monto válido.')
        const nota = window.prompt('Motivo de la corrección')
        if (!nota?.trim()) return
        start(async () => {
          const r = await correctCash(sessionId, n, nota)
          if (!r.ok) window.alert(r.error)
          router.refresh()
        })
      }}
    >
      Corregir
    </button>
  )
}
