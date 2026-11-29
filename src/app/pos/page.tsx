import Link from 'next/link'
import { requireStaff } from '@/lib/admin/auth'
import { fetchCashSummary } from '@/lib/pos/cash'

export default async function PosHome() {
  const { supabase } = await requireStaff()
  const summary = await fetchCashSummary(supabase)
  if (!summary)
    return (
      <div className="rounded-2xl bg-suave p-6 text-center">
        <p className="text-lg font-bold">Abre la caja para vender</p>
        <Link href="/pos/caja" className="mt-3 inline-block rounded-xl bg-tinta px-5 py-3 font-semibold text-white">
          Abrir caja
        </Link>
      </div>
    )
  return <p className="text-sm text-gris">Caja abierta.</p>
}
