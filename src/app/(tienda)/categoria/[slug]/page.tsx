import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { CatalogResults, GridSkeleton } from '@/components/tienda/CatalogResults'
import { parseFilter } from '@/lib/catalog/filter-params'
import { getCategories } from '@/lib/catalog/queries'

export async function generateStaticParams() {
  return (await getCategories()).map((c) => ({ slug: c.slug }))
}

export async function generateMetadata({ params }: PageProps<'/categoria/[slug]'>): Promise<Metadata> {
  const { slug } = await params
  const c = (await getCategories()).find((x) => x.slug === slug)
  return { title: c?.nombre ?? 'Categoría' }
}

async function Results({ slug, searchParams }: { slug: string; searchParams: PageProps<'/categoria/[slug]'>['searchParams'] }) {
  const filter = parseFilter(await searchParams, { categorySlug: slug })
  return <CatalogResults filter={filter} emptyText="Aún no hay productos aquí" />
}

export default function CategoriaPage({ params, searchParams }: PageProps<'/categoria/[slug]'>) {
  return (
    <Suspense fallback={<GridSkeleton />}>
      <Categoria params={params} searchParams={searchParams} />
    </Suspense>
  )
}

async function Categoria({ params, searchParams }: PageProps<'/categoria/[slug]'>) {
  const { slug } = await params
  const c = (await getCategories()).find((x) => x.slug === slug)
  if (!c) notFound()
  return (
    <>
      <h1 className="px-4 pb-3 pt-4 font-display text-3xl font-extrabold tracking-tighter">{c.nombre}</h1>
      <Suspense fallback={<GridSkeleton />}>
        <Results slug={slug} searchParams={searchParams} />
      </Suspense>
    </>
  )
}
