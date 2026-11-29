import Image from 'next/image'
import Link from 'next/link'
import type { Category } from '@/lib/catalog/types'

const tiles = ['bg-rosa', 'bg-amarillo', 'bg-menta', 'bg-lila']

export function CategoryGrid({ categories }: { categories: Category[] }) {
  if (!categories.length) return null
  return (
    <nav aria-label="Categorías" className="px-4">
      <ul className="grid grid-cols-4 gap-2.5 sm:grid-cols-6">
        {categories.map((c, i) => (
          <li key={c.id}>
            <Link href={`/categoria/${c.slug}`} className="block text-center">
              <span className={`relative mb-1.5 grid aspect-square place-items-center overflow-hidden rounded-[18px] border-2 border-tinta ${tiles[i % tiles.length]}`}>
                {c.imagen_url ? (
                  <Image src={c.imagen_url} alt="" fill sizes="80px" className="object-cover" />
                ) : (
                  <span className="font-display text-2xl font-extrabold">{c.nombre.charAt(0)}</span>
                )}
              </span>
              <span className="font-display text-xs font-bold leading-tight">{c.nombre}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
