import Link from 'next/link'
import { requireAdmin } from '@/lib/admin/auth'
import { fetchDashboard } from '@/lib/admin/dashboard'
import { formatCOP } from '@/lib/domain/money'

export default async function AdminHome() {
  const { supabase } = await requireAdmin()
  const d = await fetchDashboard(supabase, new Date())
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Panel</h1>
      <div className="grid gap-4 sm:grid-cols-2">
        <Link href="/admin/pedidos?estado=nuevo" className="rounded-xl border border-black/10 bg-white p-5 hover:shadow-sm">
          <p className="text-sm text-neutral-500">Pedidos nuevos hoy</p>
          <p className="mt-1 text-3xl font-bold">{d.nuevosHoy}</p>
        </Link>
        <div className="rounded-xl border border-black/10 bg-white p-5">
          <p className="text-sm text-neutral-500">Ventas confirmadas (7 días)</p>
          <p className="mt-1 text-3xl font-bold">{formatCOP(d.ventasSemana)}</p>
        </div>
      </div>
      <section className="rounded-xl border border-black/10 bg-white p-5">
        <h2 className="font-semibold">Poco stock (3 o menos)</h2>
        {d.pocoStock.length ? (
          <ul className="mt-3 divide-y divide-black/5 text-sm">
            {d.pocoStock.map((v) => (
              <li key={v.variantId} className="flex justify-between py-2">
                <span>{v.nombre}</span>
                <span className="font-semibold text-amber-700">{v.stock}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-neutral-500">Todo bien por ahora.</p>
        )}
      </section>
    </div>
  )
}
