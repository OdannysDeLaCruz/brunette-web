import Link from 'next/link'
import { Sticker } from '@/components/ui/Sticker'
import type { ProductSummary } from '@/lib/catalog/types'
import { getAvailability } from '@/lib/domain/availability'
import { formatCOP } from '@/lib/domain/money'
import { ProductImage } from './ProductImage'
import { QuickAdd } from './QuickAdd'

const pastels = ['bg-rosa', 'bg-menta', 'bg-lila', 'bg-amarillo/50']
const pastelFor = (id: string) => pastels[[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % pastels.length]

export function ProductCard({ p }: { p: ProductSummary }) {
  const href = `/producto/${p.slug}`
  const single = p.variants.length === 1
  const soldOut = p.variants.every((v) => getAvailability(v).kind === 'sold_out')
  const swatches = p.variants.filter((v) => v.swatchHex && v.label)

  return (
    <article className="flex flex-col rounded-[20px] border-2 border-tinta bg-white p-2">
      <Link href={href} className={`relative block aspect-square overflow-hidden rounded-[14px] ${pastelFor(p.id)}`}>
        <ProductImage src={p.imageUrl} alt={p.name} tone={p.variants[0]?.swatchHex} kind={p.categorySlug === 'trenzas' ? 'hair' : 'other'} />
        <div className="absolute left-1.5 top-1.5 flex flex-col items-start gap-1">
          {p.price.pct > 0 && <Sticker rotate={-5}>-{p.price.pct}%</Sticker>}
          {p.nuevo && p.price.pct === 0 && <Sticker tone="fucsia" rotate={-4}>¡Nuevo!</Sticker>}
        </div>
        {soldOut && (
          <span className="absolute inset-x-2 bottom-2 rounded-lg bg-tinta/85 py-1 text-center text-xs font-bold text-white">Agotado</span>
        )}
      </Link>

      <Link href={href} className="mt-2 line-clamp-2 min-h-[2.5em] px-0.5 text-[13px] font-semibold leading-tight">
        {p.name}
      </Link>

      {swatches.length > 1 && (
        <div className="mt-1 flex items-center gap-1 px-0.5" aria-label={`${swatches.length} colores`}>
          {swatches.slice(0, 5).map((v) => (
            <span key={v.id} className="size-3.5 rounded-full border border-tinta/30" style={{ background: v.swatchHex! }} />
          ))}
          {swatches.length > 5 && <span className="text-[11px] text-gris">+{swatches.length - 5}</span>}
        </div>
      )}

      <div className="mt-auto flex items-end justify-between gap-1 px-0.5 pt-1.5">
        <div className="leading-none">
          {p.price.pct > 0 && <s className="block text-[11px] text-gris">{formatCOP(p.price.original)}</s>}
          <span className="font-display text-[15px] font-extrabold tracking-tight">
            {p.price.desde ? `desde ${formatCOP(p.price.final)}` : formatCOP(p.price.final)}
          </span>
        </div>
        {!soldOut &&
          (single ? (
            <QuickAdd p={p} />
          ) : (
            <Link
              href={href}
              aria-label={`Elegir color de ${p.name}`}
              className="grid size-9 place-items-center rounded-xl bg-fucsia font-display text-xl font-extrabold text-white"
            >
              +
            </Link>
          ))}
      </div>
    </article>
  )
}
