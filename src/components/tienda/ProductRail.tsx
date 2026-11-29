import Link from 'next/link'
import type { ProductSummary } from '@/lib/catalog/types'
import { ProductCard } from './ProductCard'

export function ProductRail({ title, products, href }: { title: string; products: ProductSummary[]; href?: string }) {
  if (!products.length) return null
  return (
    <section className="mt-7">
      <div className="mb-2.5 flex items-baseline justify-between px-4">
        <h2 className="font-display text-xl font-extrabold tracking-tight">{title}</h2>
        {href && (
          <Link href={href} className="text-sm font-bold text-fucsia">
            Ver todo →
          </Link>
        )}
      </div>
      <ul className="no-scrollbar flex snap-x gap-3 overflow-x-auto px-4 pb-2">
        {products.map((p) => (
          <li key={p.id} className="w-[44%] shrink-0 snap-start sm:w-[30%] lg:w-[22%]">
            <ProductCard p={p} />
          </li>
        ))}
      </ul>
    </section>
  )
}
