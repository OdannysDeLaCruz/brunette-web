import Link from 'next/link'
import { EntryScreen } from '@/components/admin/EntryScreen'
import { requireAdmin } from '@/lib/admin/auth'
import { fetchEntryOptions } from '@/lib/admin/inventory'

export default async function NuevaEntrada() {
  const { supabase } = await requireAdmin()
  const options = await fetchEntryOptions(supabase)
  return (
    <div className="space-y-4">
      <Link href="/admin/inventario" className="text-sm text-neutral-500">
        ← Inventario
      </Link>
      <div>
        <h1 className="text-2xl font-bold">Entrada de mercancía</h1>
        <p className="text-sm text-neutral-500">Registra una compra al proveedor: sube el stock y recalcula el costo promedio de cada producto.</p>
      </div>
      <EntryScreen options={options} />
    </div>
  )
}
