'use client'

import { useState } from 'react'
import { quickUpdateVariant } from '@/app/admin/(protegido)/productos/actions'

/** Edita stock o precio en la lista; guarda al salir del campo. */
export function QuickEditCell({ variantId, field, value, label }: { variantId: string; field: 'stock' | 'precio'; value: number | null; label: string }) {
  const [v, setV] = useState(value == null ? '' : String(value))
  const [state, setState] = useState<'idle' | 'saving' | 'ok' | 'error'>('idle')

  async function save() {
    const parsed = v.trim() === '' ? null : Number(v)
    if (parsed === value) return
    if (field === 'stock' && parsed == null) return setState('error')
    setState('saving')
    const r = await quickUpdateVariant(variantId, { [field]: parsed })
    setState(r.ok ? 'ok' : 'error')
  }

  return (
    <input
      aria-label={label}
      type="number"
      min={0}
      value={v}
      placeholder={field === 'precio' ? 'igual' : ''}
      onChange={(e) => {
        setV(e.target.value)
        setState('idle')
      }}
      onBlur={save}
      onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
      className={`h-8 w-20 rounded-md border px-2 text-sm ${state === 'error' ? 'border-red-500' : state === 'ok' ? 'border-green-500' : 'border-black/15'}`}
    />
  )
}
