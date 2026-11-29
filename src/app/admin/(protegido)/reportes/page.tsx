import Link from 'next/link'
import { ReportFilters } from '@/components/admin/ReportFilters'
import { Card } from '@/components/admin/ui'
import { requireAdmin } from '@/lib/admin/auth'
import { fetchReport, groupByMonth, parseReportFilter, type TopRow } from '@/lib/admin/reports'
import { formatCOP } from '@/lib/domain/money'
import { formatQty } from '@/lib/domain/units'

const fmtDay = (s: string) =>
  s.length === 7
    ? new Intl.DateTimeFormat('es-CO', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${s}-01T12:00:00Z`))
    : new Intl.DateTimeFormat('es-CO', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${s}T12:00:00Z`))

function Stat({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: 'good' | 'bad' }) {
  return (
    <div className="rounded-xl border border-black/10 bg-white p-4">
      <p className="text-xs text-neutral-500">{label}</p>
      <p className={`mt-1 text-2xl font-bold ${tone === 'good' ? 'text-green-700' : tone === 'bad' ? 'text-red-600' : ''}`}>{value}</p>
      {hint && <p className="mt-0.5 text-xs text-neutral-500">{hint}</p>}
    </div>
  )
}

function TopList({ title, rows, value }: { title: string; rows: TopRow[]; value: (r: TopRow) => string }) {
  return (
    <Card title={title}>
      {rows.length === 0 ? (
        <p className="text-sm text-neutral-500">Sin ventas.</p>
      ) : (
        <ol className="space-y-1.5 text-sm">
          {rows.map((r, i) => (
            <li key={r.variant_id} className="flex gap-2">
              <span className="w-5 text-neutral-400">{i + 1}.</span>
              <span className="min-w-0 flex-1 truncate">
                {r.producto}
                {r.color ? ` · ${r.color}` : ''}
              </span>
              <span className="font-semibold">{value(r)}</span>
            </li>
          ))}
        </ol>
      )}
    </Card>
  )
}

export default async function ReportesAdmin({ searchParams }: PageProps<'/admin/reportes'>) {
  const { supabase } = await requireAdmin()
  const f = parseReportFilter(await searchParams, new Date())
  const { summary: s, daily, top } = await fetchReport(supabase, f)
  const days = (new Date(`${f.hasta}T12:00:00Z`).getTime() - new Date(`${f.desde}T12:00:00Z`).getTime()) / 86400_000 + 1
  const byMonth = days > 62
  const rows = byMonth ? groupByMonth(daily) : daily
  const qs = new URLSearchParams({ r: f.preset, desde: f.desde, hasta: f.hasta, canal: f.canal, tipo: f.tipo }).toString()

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Reportes</h1>
          <p className="text-sm text-neutral-500">
            {f.desde === f.hasta ? fmtDay(f.desde) : `${fmtDay(f.desde)} — ${fmtDay(f.hasta)}`} · ventas locales y pedidos online entregados
          </p>
        </div>
        <div className="flex gap-2 text-sm">
          <a href={`/admin/reportes/export?${qs}`} download className="rounded-lg border border-black/15 bg-white px-3 py-2 font-semibold">
            Exportar por día
          </a>
          <a href={`/admin/reportes/export?${qs}&tipo_archivo=lineas`} download className="rounded-lg border border-black/15 bg-white px-3 py-2 font-semibold">
            Exportar detalle
          </a>
        </div>
      </div>
      <ReportFilters preset={f.preset} desde={f.desde} hasta={f.hasta} canal={f.canal} tipo={f.tipo} />

      {s.lineas_sin_costo > 0 && (
        <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          {s.lineas_sin_costo} {s.lineas_sin_costo === 1 ? 'línea vendida no tiene' : 'líneas vendidas no tienen'} costo: su ganancia aparece como si el costo fuera $0.{' '}
          <Link href="/admin/inventario?sincosto=1" className="font-semibold underline">
            Cargar costos
          </Link>
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Ventas" value={formatCOP(s.ventas)} hint={`${s.n_ventas} ventas · ticket ${formatCOP(s.ticket_promedio)}`} />
        <Stat label="Base (costo de lo vendido)" value={formatCOP(s.base)} hint="Lo que se recupera para reponer" />
        <Stat label="Ganancia" value={formatCOP(s.ganancia)} hint={`Margen ${s.margen.toLocaleString('es-CO')}%`} tone="good" />
        <Stat label="Descuentos otorgados" value={formatCOP(s.descuentos)} hint="Rebajado bajo el precio de lista" />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Pérdidas de inventario" value={formatCOP(s.perdidas)} hint="Daños y pérdidas, al costo" tone={s.perdidas ? 'bad' : undefined} />
        <Stat label="Gastos de caja" value={formatCOP(s.gastos)} hint="Los retiros no cuentan" tone={s.gastos ? 'bad' : undefined} />
        <Stat label="Ganancia neta" value={formatCOP(s.ganancia_neta)} hint="Ganancia − pérdidas − gastos" tone={s.ganancia_neta >= 0 ? 'good' : 'bad'} />
        <Stat
          label="Anuladas"
          value={String(s.anuladas)}
          hint={s.anuladas_despues_cierre ? `${s.anuladas_despues_cierre} después del cierre de caja` : 'No cuentan en las ventas'}
        />
      </div>

      <Card title="Por medio de pago">
        <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <p>
            Efectivo <b className="block text-lg">{formatCOP(s.por_medio.efectivo)}</b>
            {s.por_medio.fuera_de_caja > 0 && <span className="text-xs text-amber-700">{formatCOP(s.por_medio.fuera_de_caja)} fuera de caja</span>}
          </p>
          <p>
            Nequi <b className="block text-lg">{formatCOP(s.por_medio.nequi)}</b>
          </p>
          <p>
            Daviplata <b className="block text-lg">{formatCOP(s.por_medio.daviplata)}</b>
          </p>
          {s.por_medio.desconocido > 0 && (
            <p>
              Sin dato <b className="block text-lg">{formatCOP(s.por_medio.desconocido)}</b>
              <span className="text-xs text-neutral-500">pedidos de antes del POS</span>
            </p>
          )}
        </div>
      </Card>

      <div className="overflow-x-auto rounded-xl border border-black/10 bg-white">
        <table className="w-full min-w-[560px] text-sm">
          <thead className="border-b border-black/10 text-left text-xs text-neutral-500">
            <tr>
              <th className="p-3">{byMonth ? 'Mes' : 'Día'}</th>
              <th className="p-3 text-right">Ventas</th>
              <th className="p-3 text-right">Base</th>
              <th className="p-3 text-right">Ganancia</th>
              <th className="p-3 text-right">N.º ventas</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {rows.map((r) => (
              <tr key={r.fecha}>
                <td className="p-3 capitalize">{fmtDay(r.fecha)}</td>
                <td className="p-3 text-right">{formatCOP(r.ventas)}</td>
                <td className="p-3 text-right">{formatCOP(r.base)}</td>
                <td className="p-3 text-right font-semibold text-green-700">{formatCOP(r.ganancia)}</td>
                <td className="p-3 text-right">{r.n_ventas}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <p className="p-6 text-center text-sm text-neutral-500">No hay ventas en este rango.</p>}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <TopList title="Más vendidos (cantidad)" rows={top.cantidad} value={(r) => formatQty(r.cantidad, r.unidad)} />
        <TopList title="Más ingreso" rows={top.ingreso} value={(r) => formatCOP(r.ingreso)} />
        <TopList title="Más ganancia" rows={top.ganancia} value={(r) => formatCOP(r.ganancia)} />
      </div>
    </div>
  )
}
