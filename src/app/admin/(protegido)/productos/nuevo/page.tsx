import Link from 'next/link'
import { ProductForm, emptyProduct } from '@/components/admin/ProductForm'
import { requireAdmin } from '@/lib/admin/auth'

export default async function NuevoProducto() {
  const { supabase } = await requireAdmin()
  const [{ data: cats }, { data: fams }] = await Promise.all([
    supabase.from('categories').select('id, nombre').order('orden'),
    supabase.from('color_families').select('nombre').order('orden'),
  ])
  return (
    <div className="space-y-4">
      <Link href="/admin/productos" className="text-sm text-neutral-500">
        ← Productos
      </Link>
      <h1 className="text-2xl font-bold">Nuevo producto</h1>
      <p className="text-sm text-neutral-500">Las fotos se agregan después de guardar.</p>
      <ProductForm initial={emptyProduct} categories={cats ?? []} familias={(fams ?? []).map((f) => f.nombre)} />
    </div>
  )
}
