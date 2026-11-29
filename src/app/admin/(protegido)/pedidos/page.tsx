import Form from 'next/form'
import Link from 'next/link'
import { requireAdmin } from '@/lib/admin/auth'
import { formatCOP } from '@/lib/domain/money'

const tabs = [
  ['nuevo', 'Nuevos'],
  ['confirmado', 'Confirmados'],
  ['entregado', 'Entregados'],
  ['cancelado', 'Cancelados'],
] as const
const entrega = { domicilio: 'Domicilio', recogida: 'Recoge en tienda', corregimiento: 'Corregimiento · cotizar' } as const

export default async function PedidosAdmin({ searchParams }: PageProps<'/admin/pedidos'>) {
  const { supabase } = await requireAdmin()
  const sp = await searchParams
  const estado = (tabs.find(([k]) => k === sp.estado)?.[0] ?? 'nuevo') as (typeof tabs)[number][0]
  const q = typeof sp.q === 'string' ? sp.q.trim().replace(/[,()]/g, '') : ''

  let query = supabase.from('orders').select('id, codigo, nombre, celular, tipo_entrega, subtotal, created_at, municipio').order('created_at', { ascending: false }).limit(200)
  if (q) query = query.or(`codigo.ilike.%${q}%,nombre.ilike.%${q}%,celular.ilike.%${q.replace(/\D/g, '') || q}%`)
  else query = query.eq('estado', estado)
  const { data } = await query

  const fmt = new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', dateStyle: 'medium', timeStyle: 'short' })

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Pedidos</h1>
      <div className="flex flex-wrap items-center gap-2">
        {tabs.map(([k, label]) => (
          <Link key={k} href={`/admin/pedidos?estado=${k}`} className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${!q && k === estado ? 'bg-neutral-900 text-white' : 'bg-white ring-1 ring-black/10'}`}>
            {label}
          </Link>
        ))}
        <Form action="/admin/pedidos" className="ml-auto flex gap-2">
          <input name="q" defaultValue={q} placeholder="Código, nombre o celular" className="h-9 rounded-lg border border-black/15 px-3 text-sm" />
          <button className="h-9 rounded-lg border border-black/15 bg-white px-3 text-sm font-semibold">Buscar</button>
        </Form>
      </div>
      <div className="overflow-x-auto rounded-xl border border-black/10 bg-white">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="border-b border-black/10 text-left text-xs text-neutral-500">
            <tr>
              <th className="p-3">Pedido</th>
              <th className="p-3">Cliente</th>
              <th className="p-3">Entrega</th>
              <th className="p-3">Subtotal</th>
              <th className="p-3">Fecha</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {(data ?? []).map((o) => (
              <tr key={o.id} className="hover:bg-neutral-50">
                <td className="p-3 font-semibold">
                  <Link href={`/admin/pedidos/${o.id}`} className="hover:underline">
                    #{o.codigo}
                  </Link>
                </td>
                <td className="p-3">
                  {o.nombre}
                  <span className="block text-xs text-neutral-500">{o.celular}</span>
                </td>
                <td className="p-3">
                  {entrega[o.tipo_entrega]}
                  {o.municipio && <span className="block text-xs text-neutral-500">{o.municipio}</span>}
                </td>
                <td className="p-3">{formatCOP(o.subtotal)}</td>
                <td className="p-3 text-neutral-500">{fmt.format(new Date(o.created_at))}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!data?.length && <p className="p-6 text-center text-sm text-neutral-500">No hay pedidos aquí.</p>}
      </div>
    </div>
  )
}
