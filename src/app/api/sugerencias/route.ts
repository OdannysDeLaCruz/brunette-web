import type { NextRequest } from 'next/server'
import { listProducts } from '@/lib/catalog/queries'

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get('q')?.trim() ?? ''
  if (q.length < 2) return Response.json({ items: [] })
  const products = await listProducts({ q })
  return Response.json({
    items: products.slice(0, 6).map((p) => ({ slug: p.slug, name: p.name, imageUrl: p.imageUrl })),
  })
}
