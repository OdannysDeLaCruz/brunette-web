'use client'

import { useRouter } from 'next/navigation'
import { createSale, quickAdjust, searchForPos, voidSale } from '@/app/pos/actions'
import type { PosProduct } from '@/lib/pos/search'
import { PosRegister } from './PosRegister'
import type { TodaySale } from './TodaySales'

/** Conecta la pantalla de venta con las acciones del servidor. */
export function PosScreen(props: { rol: 'admin' | 'vendedor'; cap: number; tienda: string; quick: PosProduct[]; today: TodaySale[] }) {
  const router = useRouter()
  return <PosRegister {...props} search={searchForPos} createSale={createSale} voidSale={voidSale} quickAdjust={quickAdjust} onChange={() => router.refresh()} />
}
