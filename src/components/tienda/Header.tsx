import Link from 'next/link'
import { CartBadge } from './CartBadge'
import { Logo } from './Logo'
import { SearchBox } from './SearchBox'

export function Header({ storeName }: { storeName: string }) {
  return (
    <header className="sticky top-0 z-30 border-b-2 border-tinta/10 bg-crema/95 backdrop-blur">
      <div className="mx-auto max-w-5xl px-4 pb-3 pt-4">
        <div className="flex items-center justify-between gap-3">
          <Link href="/" aria-label={`${storeName} — inicio`}>
            <Logo name={storeName} />
          </Link>
          <CartBadge />
        </div>
        <SearchBox className="mt-3" />
      </div>
    </header>
  )
}
