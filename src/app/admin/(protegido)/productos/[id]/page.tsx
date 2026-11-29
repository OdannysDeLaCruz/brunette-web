import { specialPricesOf } from '@/lib/domain/customer-price'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ImageUploader } from '@/components/admin/ImageUploader'
import { ProductForm } from '@/components/admin/ProductForm'
import { requireAdmin } from '@/lib/admin/auth'
import type { ProductFormData } from '@/lib/admin/products'

export default async function EditarProducto({ params }: PageProps<'/admin/productos/[id]'>) {
  const { supabase } = await requireAdmin()
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()

  const [{ data: p }, { data: cats }, { data: fams }] = await Promise.all([
    supabase
      .from('products')
      .select('*, product_variants(*), product_images(id, url, variant_id, orden), product_special_prices(precio_peinadora, precio_mayorista)')
      .eq('id', id)
      .maybeSingle(),
    supabase.from('categories').select('id, nombre').order('orden'),
    supabase.from('color_families').select('nombre').order('orden'),
  ])
  if (!p) notFound()

  const variants = [...p.product_variants].filter((v) => v.activa || !v.oculta).sort((a, b) => a.orden - b.orden)
  const hidden = variants.find((v) => v.oculta)
  const colored = variants.filter((v) => !v.oculta)
  const hasColors = colored.length > 0 || !hidden

  const initial: ProductFormData = {
    id: p.id,
    nombre: p.nombre,
    category_id: p.category_id,
    descripcion: p.descripcion,
    peso_g: p.peso_g,
    precio: p.precio,
    descuento_pct: p.descuento_pct,
    descuento_desde: p.descuento_desde,
    descuento_hasta: p.descuento_hasta,
    nuevo: p.nuevo,
    destacado: p.destacado,
    activo: p.activo,
    unidad: p.unidad as 'unidad' | 'gramo',
    minimo: p.minimo,
    salto: p.salto,
    ...specialPricesOf(p.product_special_prices),
    hasColors,
    stock: hidden?.stock ?? 0,
    stock_original: hidden?.stock,
    dias_entrega: hidden?.dias_entrega ?? null,
    variants: colored.map((v) => ({
      id: v.id,
      nombre_color: v.nombre_color,
      codigo_color: v.codigo_color,
      muestra_hex: v.muestra_hex,
      familia_color: v.familia_color,
      precio: v.precio,
      stock: v.stock,
      stock_original: v.stock,
      dias_entrega: v.dias_entrega,
      activa: v.activa,
    })),
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Link href="/admin/productos" className="text-sm text-neutral-500">
          ← Productos
        </Link>
        <Link href={`/producto/${p.slug}`} target="_blank" className="text-sm text-neutral-500">
          Ver en la tienda ↗
        </Link>
      </div>
      <h1 className="text-2xl font-bold">{p.nombre}</h1>
      <ImageUploader
        productId={p.id}
        variants={colored.filter((v) => v.activa).map((v) => ({ id: v.id, label: v.codigo_color || v.nombre_color || 'color' }))}
        initial={p.product_images}
      />
      <ProductForm initial={initial} categories={cats ?? []} familias={(fams ?? []).map((f) => f.nombre)} />
    </div>
  )
}
