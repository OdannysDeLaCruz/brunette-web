import type { Metadata } from 'next'
import { Suspense } from 'react'
import { CatalogResults, GridSkeleton } from '@/components/tienda/CatalogResults'
import { parseFilter } from '@/lib/catalog/filter-params'

export const metadata: Metadata = { title: 'Buscar', robots: { index: false } }

async function Results({ searchParams }: { searchParams: PageProps<'/buscar'>['searchParams'] }) {
  const sp = await searchParams
  const filter = parseFilter(sp)
  return (
    <>
      <h1 className="px-4 pb-3 pt-4 font-display text-2xl font-extrabold tracking-tight">
        {filter.q ? <>Resultados para “{filter.q}”</> : filter.enDescuento ? 'En descuento' : 'Todos los productos'}
      </h1>
      <CatalogResults filter={filter} emptyText={filter.q ? `No encontramos “${filter.q}”` : 'No hay productos con esos filtros'} />
    </>
  )
}

export default function BuscarPage({ searchParams }: PageProps<'/buscar'>) {
  return (
    <Suspense fallback={<GridSkeleton />}>
      <Results searchParams={searchParams} />
    </Suspense>
  )
}
