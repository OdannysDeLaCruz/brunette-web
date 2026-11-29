'use client'

import Link from 'next/link'
import { BagIcon } from '@/components/ui/icons'
import { cartCount, useCart } from '@/lib/cart/store'
import { useHydrated } from '@/lib/use-hydrated'

export function CartBadge() {
  const hydrated = useHydrated()
  const count = useCart((s) => cartCount(s.lines))
  const n = hydrated ? count : 0
  return (
    <Link
      href="/carrito"
      aria-label={`Carrito, ${n} ${n === 1 ? 'producto' : 'productos'}`}
      className="relative grid size-10 place-items-center rounded-xl bg-suave text-tinta"
    >
      <BagIcon width={19} height={19} />
      {n > 0 && (
        <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-fucsia px-1.5 text-center text-[11px] font-bold leading-5 text-white">{n}</span>
      )}
    </Link>
  )
}
