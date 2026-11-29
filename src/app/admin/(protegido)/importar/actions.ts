'use server'

import { updateTag } from 'next/cache'
import { requireAdmin } from '@/lib/admin/auth'
import { applyImport as apply, loadCatalog, type ApplyResult } from '@/lib/csv/apply'
import type { RowError } from '@/lib/csv/columns'
import { parseCsv } from '@/lib/csv/parse'
import { describeCostChanges, describeStockChanges, planImport } from '@/lib/csv/plan-import'

export type ImportPreview = {
  productCreates: number
  variantCreates: number
  productUpdates: number
  variantUpdates: number
  images: number
  newCategories: string[]
  stockChanges: { label: string; from: number; to: number }[]
  costChanges: { label: string; from: number | null; to: number }[]
  errors: RowError[]
}

async function plan(text: string) {
  const { supabase } = await requireAdmin()
  const parsed = parseCsv(text)
  const catalog = await loadCatalog(supabase)
  const p = planImport(parsed.rows, catalog)
  p.errors = [...parsed.errors, ...p.errors].sort((a, b) => a.row - b.row)
  return { supabase, plan: p, catalog }
}

export async function previewImport(text: string): Promise<ImportPreview> {
  const { plan: p, catalog } = await plan(text)
  return {
    productCreates: p.productCreates.length,
    variantCreates: p.variantCreates.length,
    productUpdates: p.productUpdates.length,
    variantUpdates: p.variantUpdates.length,
    images: p.imageUrls.reduce((n, t) => n + t.urls.length, 0),
    newCategories: p.newCategories,
    stockChanges: describeStockChanges(p, catalog),
    costChanges: describeCostChanges(p, catalog),
    errors: p.errors,
  }
}

export async function applyImportAction(text: string): Promise<{ ok: true; result: ApplyResult } | { ok: false; error: string }> {
  const { supabase, plan: p } = await plan(text)
  if (p.errors.length) return { ok: false, error: 'El archivo tiene errores. Corrígelos y vuelve a revisar.' }
  const result = await apply(supabase, p)
  updateTag('catalog')
  return { ok: true, result }
}
