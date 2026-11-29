import { CashScreen } from '@/components/pos/CashScreen'
import { requireStaff } from '@/lib/admin/auth'
import { fetchCashSummary } from '@/lib/pos/cash'

export default async function CajaPos() {
  const { supabase } = await requireStaff()
  const summary = await fetchCashSummary(supabase)
  return <CashScreen summary={summary} />
}
