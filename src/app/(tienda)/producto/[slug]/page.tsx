import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { ProductDetail } from '@/components/tienda/ProductDetail'
import { ProductRail } from '@/components/tienda/ProductRail'
import { getAllProductSlugs, getProductBySlug } from '@/lib/catalog/queries'
import { formatCOP } from '@/lib/domain/money'

export async function generateStaticParams() {
  const slugs = await getAllProductSlugs()
  return slugs.length ? slugs.map(({ slug }) => ({ slug })) : [{ slug: '_' }]
}

export async function generateMetadata({ params }: PageProps<'/producto/[slug]'>): Promise<Metadata> {
  const { slug } = await params
  const p = await getProductBySlug(slug)
  if (!p) return { title: 'Producto no encontrado' }
  const v = p.variants[0]
  const image = v.images[0] ?? p.images[0]
  const description = `${formatCOP(v.finalPrice)} · ${p.descripcion.slice(0, 140)}`
  return {
    title: p.name,
    description,
    openGraph: { title: `${p.name} — ${formatCOP(v.finalPrice)}`, description, images: image ? [image] : undefined, type: 'website' },
  }
}

export default async function ProductoPage({ params }: PageProps<'/producto/[slug]'>) {
  const { slug } = await params
  const p = await getProductBySlug(slug)
  if (!p) notFound()
  const { related, ...detail } = p
  return (
    <>
      <ProductDetail p={detail} />
      <div className="-mt-24 pb-28">
        <ProductRail title="También te puede servir" products={related} />
      </div>
    </>
  )
}
