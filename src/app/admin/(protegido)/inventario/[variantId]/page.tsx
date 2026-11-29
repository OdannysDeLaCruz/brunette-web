import Link from 'next/link'
import { notFound } from 'next/navigation'
import { AdjustDialog } from '@/components/admin/AdjustDialog'
import { requireAdmin } from '@/lib/admin/auth'
import { fetchKardex } from '@/lib/admin/inventory'
import { formatUnitCost } from '@/lib/domain/money'
import { formatQty } from '@/lib/domain/units'

const TIPOS: Record<string, string> = {
  entrada: 'Entrada',
  inicial: 'Inicial',
  venta_local: 'Venta local',
  anulacion_local: 'Anulación local',
  venta_online: 'Venta online',
  anulacion_online: 'Anulación online',
  ajuste: 'Ajuste',
}

const fmtDate = (iso: string) =>
  new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso))

export default async function Kardex({ params, searchParams }: PageProps<'/admin/inventario/[variantId]'>) {
  const { supabase } = await requireAdmin()
  const { variantId } = await params
  const sp = await searchParams
  const page = Math.max(1, Number(sp.p) || 1)
  const { data: v } = await supabase
    .from('product_variants')
    .select('id, nombre_color, codigo_color, stock, products(nombre, unidad), variant_costs(costo_promedio)')
    .eq('id', variantId)
    .maybeSingle()
  if (!v) notFound()
  const product = v.products as unknown as { nombre: string; unidad: 'unidad' | 'gramo' }
  const costo = v.variant_costs ? Number((v.variant_costs as unknown as { costo_promedio: number }).costo_promedio) : null
  const color = v.codigo_color ?? v.nombre_color
  const label = color ? `${product.nombre} · ${color}` : product.nombre
  const { rows, hasMore } = await fetchKardex(supabase, variantId, page)

  return (
    <div className="space-y-4">
      <Link href="/admin/inventario" className="text-sm text-neutral-500">
        ← Inventario
      </Link>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{label}</h1>
          <p className="text-sm text-neutral-500">
            Stock {formatQty(v.stock, product.unidad)} · costo promedio {costo === null ? 'sin costo' : formatUnitCost(costo)}
            {product.unidad === 'gramo' && costo !== null && ' por gramo'}
          </p>
        </div>
        <AdjustDialog variantId={v.id} label={label} unidad={product.unidad} costo={costo} />
      </div>
      <div className="overflow-x-auto rounded-xl border border-black/10 bg-white">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="border-b border-black/10 text-left text-xs text-neutral-500">
            <tr>
              <th className="p-3">Fecha</th>
              <th className="p-3">Tipo</th>
              <th className="p-3 text-right">Cantidad</th>
              <th className="p-3 text-right">Costo</th>
              <th className="p-3 text-right">Stock</th>
              <th className="p-3">Detalle</th>
              <th className="p-3">Usuario</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {rows.map((m) => (
              <tr key={m.id}>
                <td className="p-3 whitespace-nowrap">{fmtDate(m.created_at)}</td>
                <td className="p-3">{TIPOS[m.tipo] ?? m.tipo}</td>
                <td className={`p-3 text-right font-medium ${m.cantidad < 0 ? 'text-red-600' : 'text-green-700'}`}>
                  {m.cantidad > 0 ? '+' : ''}
                  {formatQty(m.cantidad, product.unidad)}
                </td>
                <td className="p-3 text-right">{m.costo_unitario === null ? '—' : formatUnitCost(m.costo_unitario)}</td>
                <td className="p-3 text-right">{formatQty(m.stock_resultante, product.unidad)}</td>
                <td className="p-3 text-neutral-600">{m.motivo ?? m.ref_tipo ?? ''}</td>
                <td className="p-3 text-neutral-600">{m.usuario ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex gap-3 text-sm">
        {page > 1 && <Link href={`?p=${page - 1}`}>← Más recientes</Link>}
        {hasMore && <Link href={`?p=${page + 1}`}>Más antiguos →</Link>}
      </div>
    </div>
  )
}
