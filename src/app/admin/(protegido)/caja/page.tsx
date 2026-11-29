import { CorrectCash } from '@/components/admin/CorrectCash'
import { Card } from '@/components/admin/ui'
import { requireAdmin } from '@/lib/admin/auth'
import { formatCOP } from '@/lib/domain/money'
import { differenceText, fetchCashSummary } from '@/lib/pos/cash'

const fmt = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso)) : '—'

export default async function CajaAdmin() {
  const { supabase } = await requireAdmin()
  const [open, { data: sessions }, { data: staff }] = await Promise.all([
    fetchCashSummary(supabase),
    supabase
      .from('cash_sessions')
      .select('id, abierta_por, abierta_at, base_inicial, cerrada_por, cerrada_at, efectivo_esperado, efectivo_contado, nequi_esperado, nequi_contado, daviplata_esperado, daviplata_contado, diferencia, nota, corregida_at')
      .not('cerrada_at', 'is', null)
      .order('cerrada_at', { ascending: false })
      .limit(60),
    supabase.from('staff').select('user_id, nombre'),
  ])
  const name = new Map((staff ?? []).map((s) => [s.user_id, s.nombre]))

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Caja</h1>
      <Card title="Caja abierta">
        {open ? (
          <div className="grid gap-3 text-sm sm:grid-cols-4">
            <p>
              Abierta por <b>{open.abierta_por}</b>
              <br />
              <span className="text-neutral-500">{fmt(open.abierta_at)}</span>
            </p>
            <p>
              Base <b>{formatCOP(open.base)}</b>
              <br />
              Salidas <b>{formatCOP(open.salidas.gasto + open.salidas.retiro)}</b>
            </p>
            <p>
              Efectivo {formatCOP(open.ventas.efectivo)} · Nequi {formatCOP(open.ventas.nequi)} · Daviplata {formatCOP(open.ventas.daviplata)}
            </p>
            <p className="text-base">
              Esperado en caja <b>{formatCOP(open.efectivo_esperado)}</b>
            </p>
          </div>
        ) : (
          <p className="text-sm text-neutral-500">No hay caja abierta. Se abre desde el POS.</p>
        )}
      </Card>
      <div className="overflow-x-auto rounded-xl border border-black/10 bg-white">
        <table className="w-full min-w-[900px] text-sm">
          <thead className="border-b border-black/10 text-left text-xs text-neutral-500">
            <tr>
              <th className="p-3">Cierre</th>
              <th className="p-3">Abrió / cerró</th>
              <th className="p-3 text-right">Esperado</th>
              <th className="p-3 text-right">Contado</th>
              <th className="p-3">Diferencia</th>
              <th className="p-3">Nequi / Daviplata</th>
              <th className="p-3">Nota</th>
              <th className="p-3"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {(sessions ?? []).map((s) => (
              <tr key={s.id}>
                <td className="p-3 whitespace-nowrap">{fmt(s.cerrada_at)}</td>
                <td className="p-3">
                  {name.get(s.abierta_por) ?? '—'} / {s.cerrada_por ? (name.get(s.cerrada_por) ?? '—') : '—'}
                </td>
                <td className="p-3 text-right">{s.efectivo_esperado === null ? '—' : formatCOP(s.efectivo_esperado)}</td>
                <td className="p-3 text-right">{s.efectivo_contado === null ? '—' : formatCOP(s.efectivo_contado)}</td>
                <td className={`p-3 font-medium ${!s.diferencia ? 'text-green-700' : s.diferencia < 0 ? 'text-red-600' : 'text-amber-700'}`}>
                  {s.diferencia === null ? '—' : differenceText(s.diferencia, formatCOP)}
                  {s.corregida_at && <span className="block text-xs font-normal text-neutral-500">corregida {fmt(s.corregida_at)}</span>}
                </td>
                <td className="p-3 text-xs text-neutral-600">
                  N {formatCOP(s.nequi_esperado ?? 0)}
                  {s.nequi_contado !== null && ` (vio ${formatCOP(s.nequi_contado)})`}
                  <br />D {formatCOP(s.daviplata_esperado ?? 0)}
                  {s.daviplata_contado !== null && ` (vio ${formatCOP(s.daviplata_contado)})`}
                </td>
                <td className="p-3 text-neutral-600">{s.nota}</td>
                <td className="p-3">
                  <CorrectCash sessionId={s.id} contado={s.efectivo_contado} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!sessions?.length && <p className="p-6 text-center text-sm text-neutral-500">Aún no hay cierres.</p>}
      </div>
    </div>
  )
}
