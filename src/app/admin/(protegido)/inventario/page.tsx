import Form from 'next/form'
import Link from 'next/link'
import { AdjustDialog } from '@/components/admin/AdjustDialog'
import { requireAdmin } from '@/lib/admin/auth'
import { fetchInventory, lowStock } from '@/lib/admin/inventory'
import { formatCOP, formatUnitCost } from '@/lib/domain/money'
import { formatQty } from '@/lib/domain/units'

const pct = (n: number) => `${n.toLocaleString('es-CO', { maximumFractionDigits: 1 })}%`

export default async function InventarioAdmin({ searchParams }: PageProps<'/admin/inventario'>) {
  const { supabase } = await requireAdmin()
  const sp = await searchParams
  const str = (k: string) => (typeof sp[k] === 'string' ? (sp[k] as string) : '')
  const filter = { q: str('q'), categoria: str('categoria') || undefined, poco: str('poco') === '1', sinCosto: str('sincosto') === '1' }
  const [rows, { data: cats }] = await Promise.all([fetchInventory(supabase, filter), supabase.from('categories').select('id, nombre').order('orden')])
  const totalValor = rows.reduce((a, r) => a + (r.valor ?? 0), 0)
  const sinCosto = rows.filter((r) => r.costo === null && r.stock > 0).length

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Inventario</h1>
          <p className="text-sm text-neutral-500">
            Valor del inventario (stock × costo promedio): <b className="text-neutral-900">{formatCOP(totalValor)}</b>
            {sinCosto > 0 && <span className="ml-2 text-amber-700">· {sinCosto} con stock y sin costo</span>}
          </p>
        </div>
        <Link href="/admin/inventario/entrada" className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-semibold text-white">
          + Entrada de mercancía
        </Link>
      </div>
      {str('ok') === 'entrada' && <p className="rounded-lg bg-green-50 p-3 text-sm text-green-800">Entrada guardada: stock y costo promedio actualizados.</p>}
      <Form action="/admin/inventario" className="flex flex-wrap items-center gap-2 text-sm">
        <input name="q" defaultValue={filter.q} placeholder="Buscar producto" className="h-10 flex-1 rounded-lg border border-black/15 px-3" />
        <select name="categoria" defaultValue={filter.categoria ?? ''} className="h-10 rounded-lg border border-black/15 px-2">
          <option value="">Todas las categorías</option>
          {(cats ?? []).map((c) => (
            <option key={c.id} value={c.id}>
              {c.nombre}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-1">
          <input type="checkbox" name="poco" value="1" defaultChecked={filter.poco} /> Poco stock
        </label>
        <label className="flex items-center gap-1">
          <input type="checkbox" name="sincosto" value="1" defaultChecked={filter.sinCosto} /> Sin costo
        </label>
        <button className="h-10 rounded-lg border border-black/15 bg-white px-4 font-semibold">Filtrar</button>
      </Form>
      <div className="overflow-x-auto rounded-xl border border-black/10 bg-white">
        <table className="w-full min-w-[980px] text-sm">
          <thead className="border-b border-black/10 text-left text-xs text-neutral-500">
            <tr>
              <th className="p-3">Producto · color</th>
              <th className="p-3 text-right">Stock</th>
              <th className="p-3 text-right">Costo prom.</th>
              <th className="p-3 text-right">Valor</th>
              <th className="p-3 text-right">Público</th>
              <th className="p-3 text-right">Peinadora</th>
              <th className="p-3 text-right">Mayorista</th>
              <th className="p-3"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {rows.map((r) => {
              const label = r.color ? `${r.producto} · ${r.color}` : r.producto
              const price = (t: 'publico' | 'peinadora' | 'mayorista') => (
                <td className="p-3 text-right">
                  {formatUnitCost(r.precios[t])}
                  {r.margenes && <span className={`block text-xs ${r.margenes[t] < 0 ? 'text-red-600' : 'text-neutral-500'}`}>{pct(r.margenes[t])}</span>}
                </td>
              )
              return (
                <tr key={r.variantId}>
                  <td className="p-3">
                    <Link href={`/admin/inventario/${r.variantId}`} className="font-medium hover:underline">
                      {label}
                    </Link>
                  </td>
                  <td className={`p-3 text-right ${lowStock(r.stock, r.unidad) ? 'font-semibold text-amber-700' : ''}`}>{formatQty(r.stock, r.unidad)}</td>
                  <td className="p-3 text-right">
                    {r.costo === null ? <span className="text-amber-700">sin costo</span> : formatUnitCost(r.costo)}
                    {r.unidad === 'gramo' && r.costo !== null && <span className="block text-xs text-neutral-500">por gramo</span>}
                  </td>
                  <td className="p-3 text-right">{r.valor === null ? '—' : formatCOP(r.valor)}</td>
                  {price('publico')}
                  {price('peinadora')}
                  {price('mayorista')}
                  <td className="p-3">
                    <AdjustDialog variantId={r.variantId} label={label} unidad={r.unidad} costo={r.costo} />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {rows.length === 0 && <p className="p-6 text-center text-sm text-neutral-500">No hay productos con ese filtro.</p>}
      </div>
      <p className="text-xs text-neutral-500">El % bajo cada precio es el margen sobre ese precio. Para registrar compras usa “Entrada de mercancía”: recalcula el costo promedio.</p>
    </div>
  )
}
