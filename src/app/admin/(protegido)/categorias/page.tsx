import { CategoryManager } from '@/components/admin/CategoryManager'
import { requireAdmin } from '@/lib/admin/auth'

export default async function CategoriasAdmin() {
  const { supabase } = await requireAdmin()
  const { data } = await supabase.from('categories').select('id, nombre, slug, imagen_url, activa').order('orden')
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Categorías</h1>
      <CategoryManager initial={data ?? []} />
    </div>
  )
}
