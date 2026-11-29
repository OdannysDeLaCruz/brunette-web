import type { NextRequest } from 'next/server'
import { checkAdmin } from '@/lib/admin/check'
import { fetchExportLines, fetchReport, parseReportFilter, toCsvDaily, toCsvLines } from '@/lib/admin/reports'
import { createServerSupabase } from '@/lib/supabase/server'

export async function GET(req: NextRequest) {
  const supabase = await createServerSupabase()
  if (!(await checkAdmin(supabase))) return new Response('No autorizado', { status: 401 })
  const f = parseReportFilter(Object.fromEntries(req.nextUrl.searchParams), new Date())
  const lines = req.nextUrl.searchParams.get('tipo_archivo') === 'lineas'
  const csv = lines ? toCsvLines(await fetchExportLines(supabase, f)) : toCsvDaily((await fetchReport(supabase, f)).daily)
  const name = `${lines ? 'ventas-detalle' : 'ventas-por-dia'}-${f.desde}_${f.hasta}.csv`
  return new Response(csv, { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="${name}"` } })
}
