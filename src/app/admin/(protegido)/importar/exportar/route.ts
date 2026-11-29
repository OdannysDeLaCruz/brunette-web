import { checkAdmin } from '@/lib/admin/check'
import { loadCatalog } from '@/lib/csv/apply'
import { exportCsv } from '@/lib/csv/export'
import { bogotaDate } from '@/lib/domain/time'
import { createServerSupabase } from '@/lib/supabase/server'

export async function GET() {
  const supabase = await createServerSupabase()
  if (!(await checkAdmin(supabase))) return new Response('No autorizado', { status: 401 })
  const csv = '﻿' + exportCsv(await loadCatalog(supabase))
  return new Response(csv, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="catalogo-${bogotaDate(new Date())}.csv"`,
    },
  })
}
