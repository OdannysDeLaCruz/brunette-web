'use client'

import Link from 'next/link'
import { useEffect } from 'react'
import { create } from 'zustand'

export type Toast = { id: number; title: string; detail?: string; cartLink?: boolean; tone?: 'ok' | 'info' }

const useToasts = create<{ toast: Toast | null; set: (t: Toast | null) => void }>((set) => ({
  toast: null,
  set: (toast) => set({ toast }),
}))

let seq = 0
/** Muestra un aviso breve (reemplaza al anterior). */
export function showToast(t: Omit<Toast, 'id'>) {
  useToasts.getState().set({ ...t, id: ++seq })
}

export function addedToast(name: string, added: number) {
  if (added > 0) showToast({ title: 'Agregado al carrito', detail: added > 1 ? `${added} × ${name}` : name, cartLink: true, tone: 'ok' })
  else showToast({ title: 'Ya tienes todo el stock disponible en tu carrito', detail: name, cartLink: true, tone: 'info' })
}

export function Toaster() {
  const toast = useToasts((s) => s.toast)
  const set = useToasts((s) => s.set)

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => set(null), 3000)
    return () => clearTimeout(t)
  }, [toast, set])

  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-3 z-50 flex justify-center px-3">
      {toast && (
        <div
          key={toast.id}
          role="status"
          className="pointer-events-auto flex w-full max-w-sm animate-[toast-in_.2s_ease-out] items-center gap-3 rounded-2xl bg-tinta px-4 py-3 text-white shadow-[0_10px_30px_rgba(17,17,17,.25)]"
        >
          <span aria-hidden className={`grid size-7 shrink-0 place-items-center rounded-full text-sm font-bold ${toast.tone === 'info' ? 'bg-white/20' : 'bg-exito'}`}>
            {toast.tone === 'info' ? '!' : '✓'}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold leading-tight">{toast.title}</p>
            {toast.detail && <p className="truncate text-xs text-white/70">{toast.detail}</p>}
          </div>
          {toast.cartLink && (
            <Link href="/carrito" onClick={() => set(null)} className="shrink-0 rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-fucsia">
              Ver carrito
            </Link>
          )}
        </div>
      )}
    </div>
  )
}
