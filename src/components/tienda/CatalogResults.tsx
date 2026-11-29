import { listProducts } from '@/lib/catalog/queries'
import type { CatalogFilter } from '@/lib/catalog/types'
import { Filters } from './Filters'
import { ProductCard } from './ProductCard'

export async function CatalogResults({ filter, emptyText }: { filter: CatalogFilter; emptyText: string }) {
  // las familias del filtro salen de los resultados sin filtrar por familia
  const [products, unfiltered] = await Promise.all([listProducts(filter), listProducts({ ...filter, familia: undefined })])
  const familias = [...new Set(unfiltered.flatMap((p) => p.variants.map((v) => v.familia)).filter((f): f is string => !!f))]

  return (
    <>
      <Filters familias={familias} />
      <p className="px-4 pt-3 text-xs font-semibold text-gris">
        {products.length} {products.length === 1 ? 'producto' : 'productos'}
      </p>
      {products.length ? (
        <ul className="grid grid-cols-2 gap-3 px-4 pt-2 sm:grid-cols-3 lg:grid-cols-4">
          {products.map((p) => (
            <li key={p.id}>
              <ProductCard p={p} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="mx-4 mt-6 rounded-pop-lg border-2 border-dashed border-tinta/30 p-8 text-center">
          <p className="font-display text-lg font-extrabold">{emptyText}</p>
          <p className="mt-1 text-sm text-gris">Prueba con otra palabra o quita algún filtro.</p>
        </div>
      )}
    </>
  )
}

export function GridSkeleton() {
  return (
    <ul className="grid grid-cols-2 gap-3 px-4 pt-12 sm:grid-cols-3 lg:grid-cols-4" aria-hidden>
      {Array.from({ length: 6 }, (_, i) => (
        <li key={i} className="aspect-[3/4] animate-pulse rounded-[20px] bg-tinta/5" />
      ))}
    </ul>
  )
}
