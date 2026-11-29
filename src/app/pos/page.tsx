import { NoCash } from '@/components/pos/NoCash'
import { PosScreen } from '@/components/pos/PosScreen'
import type { TodaySale } from '@/components/pos/TodaySales'
import { requireStaff } from '@/lib/admin/auth'
import { fetchCashSummary } from '@/lib/pos/cash'
import { quickProducts } from './actions'

export default async function PosHome() {
  const { supabase, rol } = await requireStaff()
  const summary = await fetchCashSummary(supabase)
  if (!summary) return <NoCash />
  const [{ data: settings }, quick, { data: today }] = await Promise.all([
    supabase.from('store_settings').select('nombre_tienda, tope_descuento_vendedor').eq('id', 1).single(),
    quickProducts(),
    supabase.rpc('pos_today'),
  ])
  return (
    <PosScreen
      rol={rol}
      cap={settings?.tope_descuento_vendedor ?? 20}
      tienda={settings?.nombre_tienda ?? 'Tienda'}
      quick={quick}
      today={(today ?? []) as unknown as TodaySale[]}
    />
  )
}
