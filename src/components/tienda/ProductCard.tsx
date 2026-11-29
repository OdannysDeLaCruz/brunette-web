import Link from 'next/link'
import { Sticker } from '@/components/ui/Sticker'
import type { ProductSummary } from '@/lib/catalog/types'
import { getAvailability } from '@/lib/domain/availability'
import { formatCOP } from '@/lib/domain/money'
import { lineAmount } from '@/lib/domain/units'
import { ProductImage } from './ProductImage'
import { QuickAdd } from './QuickAdd'

function etaOf(p: ProductSummary): { text: string; tone: string } | null {
  const kinds = p.variants.map((v) => getAvailability(v))
  if (kinds.some((a) => a.kind === 'in_stock')) return { text: 'Disponible hoy', tone: 'text-exito' }
  const back = kinds.find((a) => a.kind === 'backorder')
  if (back && back.kind === 'backorder') return { text: `Llega en ${back.days} ${back.days === 1 ? 'día' : 'días'}`, tone: 'text-[#c27a00]' }
  return null
}

export function ProductCard({ p }: { p: ProductSummary }) {
  const href = `/producto/${p.slug}`
  const single = p.variants.length === 1
  const soldOut = p.variants.every((v) => getAvailability(v).kind === 'sold_out')
  const swatches = p.variants.filter((v) => v.swatchHex && v.label)
  const eta = etaOf(p)
  const byWeight = p.unit === 'gramo'
  const min = p.min ?? 1
  // por peso se muestra el precio del mínimo: "$8.000 / 100 g"
  const shown = (n: number) => (byWeight ? `${formatCOP(lineAmount(n, min, 'gramo'))} / ${min} g` : formatCOP(n))

  return (
    <article className="flex flex-col">
      <div className="relative aspect-square overflow-hidden rounded-2xl bg-rosa">
        <Link href={href} className="absolute inset-0">
          <ProductImage src={p.imageUrl} alt={p.name} tone={p.variants[0]?.swatchHex} kind={p.categorySlug === 'trenzas' ? 'hair' : 'other'} />
        </Link>
        <div className="pointer-events-none absolute left-2 top-2 flex flex-col items-start gap-1">
          {p.price.pct > 0 && <Sticker rotate={0}>-{p.price.pct}%</Sticker>}
          {p.nuevo && p.price.pct === 0 && (
            <Sticker tone="fucsia" rotate={0}>
              ¡Nuevo!
            </Sticker>
          )}
        </div>
        {soldOut ? (
          <span className="absolute inset-x-2 bottom-2 rounded-lg bg-white/90 py-1 text-center text-xs font-bold text-gris">Agotado</span>
        ) : (
          <div className="absolute bottom-2 right-2">
            {single ? (
              <QuickAdd p={p} />
            ) : (
              <Link
                href={href}
                aria-label={`Elegir color de ${p.name}`}
                className="grid size-9 place-items-center rounded-xl bg-white text-xl font-bold text-fucsia shadow-pop-sm"
              >
                +
              </Link>
            )}
          </div>
        )}
      </div>

      <div className="px-0.5 pt-2">
        <div className="flex items-baseline gap-1.5">
          <span className="text-[15px] font-bold tracking-tight">{p.price.desde ? `desde ${shown(p.price.final)}` : shown(p.price.final)}</span>
          {p.price.pct > 0 && <s className="text-[11px] text-gris">{byWeight ? formatCOP(lineAmount(p.price.original, min, 'gramo')) : formatCOP(p.price.original)}</s>}
        </div>
        <Link href={href} className="mt-0.5 line-clamp-2 text-[12.5px] leading-tight text-tinta/70">
          {p.name}
        </Link>
        {swatches.length > 1 && (
          <div className="mt-1 flex items-center gap-1" aria-label={`${swatches.length} colores`}>
            {swatches.slice(0, 5).map((v) => (
              <span key={v.id} className="size-3 rounded-full ring-1 ring-black/10" style={{ background: v.swatchHex! }} />
            ))}
            {swatches.length > 5 && <span className="text-[11px] text-gris">+{swatches.length - 5}</span>}
          </div>
        )}
        {eta && <p className={`mt-0.5 text-[11px] font-semibold ${eta.tone}`}>{eta.text}</p>}
      </div>
    </article>
  )
}
