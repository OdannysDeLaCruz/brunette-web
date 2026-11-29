import Form from 'next/form'
import Link from 'next/link'
import { QuickEditCell } from '@/components/admin/QuickEditCell'
import { requireAdmin } from '@/lib/admin/auth'
import { formatCOP } from '@/lib/domain/money'

type Row = {
  id: string
  nombre: string
  precio: number
  activo: boolean
  categories: { nombre: string } | null
  product_variants: { id: string; codigo_color: string | null; nombre_color: string | null; stock: number; precio: number | null; activa: boolean; oculta: boolean; orden: number }[]
}

export default async function ProductosAdmin({ searchParams }: PageProps<'/admin/productos'>) {
  const { supabase } = await requireAdmin()
  const sp = await searchParams
  const q = typeof sp.q === 'string' ? sp.q.trim() : ''
  const cat = typeof sp.categoria === 'string' ? sp.categoria : ''

  let query = supabase
    .from('products')
    .select('id, nombre, precio, activo, categories(nombre), product_variants(id, codigo_color, nombre_color, stock, precio, activa, oculta, orden)')
    .order('nombre')
    .limit(500)
  if (q) query = query.ilike('nombre', `%${q}%`)
  if (cat) query = query.eq('category_id', cat)
  const [{ data }, { data: cats }] = await Promise.all([query, supabase.from('categories').select('id, nombre').order('orden')])
  const rows = (data ?? []) as unknown as Row[]

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Productos</h1>
        <Link href="/admin/productos/nuevo" className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-semibold text-white">
          + Nuevo producto
        </Link>
      </div>
      <Form action="/admin/productos" className="flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="Buscar por nombre" className="h-10 flex-1 rounded-lg border border-black/15 px-3 text-sm" />
        <select name="categoria" defaultValue={cat} className="h-10 rounded-lg border border-black/15 px-2 text-sm">
          <option value="">Todas las categorías</option>
          {(cats ?? []).map((c) => (
            <option key={c.id} value={c.id}>
              {c.nombre}
            </option>
          ))}
        </select>
        <button className="h-10 rounded-lg border border-black/15 bg-white px-4 text-sm font-semibold">Filtrar</button>
      </Form>
      <p className="text-xs text-neutral-500">Edita stock y precio directo en la tabla: se guarda al salir del campo.</p>
      <div className="overflow-x-auto rounded-xl border border-black/10 bg-white">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="border-b border-black/10 text-left text-xs text-neutral-500">
            <tr>
              <th className="p-3">Producto</th>
              <th className="p-3">Categoría</th>
              <th className="p-3">Precio</th>
              <th className="p-3">Colores · stock · precio propio</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {rows.map((p) => (
              <tr key={p.id} className="align-top">
                <td className="p-3">
                  <Link href={`/admin/productos/${p.id}`} className="font-semibold hover:underline">
                    {p.nombre}
                  </Link>
                  {!p.activo && <span className="ml-2 rounded bg-neutral-200 px-1.5 text-[10px] font-semibold">Oculto</span>}
                </td>
                <td className="p-3 text-neutral-600">{p.categories?.nombre ?? '—'}</td>
                <td className="p-3">{formatCOP(p.precio)}</td>
                <td className="space-y-1 p-3">
                  {[...p.product_variants]
                    .filter((v) => v.activa)
                    .sort((a, b) => a.orden - b.orden)
                    .map((v) => {
                      const name = v.oculta ? 'Única' : v.codigo_color || v.nombre_color || 'Color'
                      return (
                        <div key={v.id} className="flex items-center gap-2">
                          <span className="w-16 truncate text-xs text-neutral-600">{name}</span>
                          <QuickEditCell variantId={v.id} field="stock" value={v.stock} label={`Stock ${p.nombre} ${name}`} />
                          {!v.oculta && <QuickEditCell variantId={v.id} field="precio" value={v.precio} label={`Precio ${p.nombre} ${name}`} />}
                        </div>
                      )
                    })}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <p className="p-6 text-center text-sm text-neutral-500">No hay productos con ese filtro.</p>}
      </div>
    </div>
  )
}
