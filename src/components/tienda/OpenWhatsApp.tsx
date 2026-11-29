'use client'

import { useEffect } from 'react'

export const waKey = (token: string) => `wa-${token}`

/** Abre WhatsApp una sola vez al llegar a la confirmación (el enlace lo deja el checkout en sessionStorage). */
export function OpenWhatsApp({ token }: { token: string }) {
  useEffect(() => {
    const url = sessionStorage.getItem(waKey(token))
    if (!url) return
    sessionStorage.removeItem(waKey(token))
    window.location.href = url
  }, [token])
  return null
}
