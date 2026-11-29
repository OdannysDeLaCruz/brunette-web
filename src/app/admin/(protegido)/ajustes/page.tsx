import { SettingsForm } from '@/components/admin/SettingsForm'
import { requireAdmin } from '@/lib/admin/auth'
import { saveSettings } from './actions'

export default async function AjustesPage() {
  const { supabase } = await requireAdmin()
  const [{ data: s }, { data: fams }] = await Promise.all([
    supabase.from('store_settings').select('*').eq('id', 1).single(),
    supabase.from('color_families').select('nombre').order('orden'),
  ])
  if (!s) return <p>No hay ajustes. Aplica las migraciones y el seed.</p>
  const { id: _id, ...rest } = s
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Ajustes</h1>
      <SettingsForm initial={{ ...rest, familias: (fams ?? []).map((f) => f.nombre) }} save={saveSettings} />
    </div>
  )
}
