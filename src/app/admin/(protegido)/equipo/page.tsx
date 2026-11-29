import { TeamManager } from '@/components/admin/TeamManager'
import { requireAdmin } from '@/lib/admin/auth'
import { listStaff } from '@/lib/admin/team'
import { createAdminSupabase } from '@/lib/supabase/admin'

export default async function EquipoAdmin() {
  const { userId } = await requireAdmin()
  const staff = await listStaff(createAdminSupabase())
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Equipo</h1>
        <p className="text-sm text-neutral-500">Las vendedoras solo entran al POS y a la caja del día. No ven costos ni ganancias.</p>
      </div>
      <TeamManager staff={staff} me={userId} />
    </div>
  )
}
