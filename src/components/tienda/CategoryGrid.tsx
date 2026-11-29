import Image from 'next/image'
import Link from 'next/link'
import type { Category } from '@/lib/catalog/types'

export function CategoryGrid({ categories }: { categories: Category[] }) {
  if (!categories.length) return null
  return (
    <nav aria-label="Categorías">
      <ul className="no-scrollbar flex gap-4 overflow-x-auto px-4 pb-1">
        {categories.map((c) => (
          <li key={c.id} className="w-16 shrink-0">
            <Link href={`/categoria/${c.slug}`} className="block text-center">
              <span className="relative mx-auto mb-1.5 grid size-16 place-items-center overflow-hidden rounded-full bg-suave">
                {c.imagen_url ? (
                  <Image src={c.imagen_url} alt="" fill sizes="64px" className="object-cover" />
                ) : (
                  <span className="text-lg font-bold text-fucsia">{c.nombre.charAt(0)}</span>
                )}
              </span>
              <span className="block text-[11px] font-semibold leading-tight">{c.nombre}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
