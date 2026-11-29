'use client'

import { useSyncExternalStore } from 'react'

const subscribe = () => () => {}

/** true en el cliente tras hidratar; evita desajustes con el carrito guardado en localStorage. */
export function useHydrated(): boolean {
  return useSyncExternalStore(subscribe, () => true, () => false)
}
