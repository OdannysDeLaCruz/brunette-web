import Image from 'next/image'

/** Foto del producto o, si no hay, una ilustración de relleno de marca (mechón con el color de la muestra). */
export function ProductImage({
  src,
  alt,
  tone,
  kind = 'hair',
  sizes = '(max-width: 640px) 50vw, 240px',
  priority = false,
  className = '',
}: {
  src: string | null
  alt: string
  tone?: string | null
  kind?: 'hair' | 'other'
  sizes?: string
  priority?: boolean
  className?: string
}) {
  if (src) {
    return <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className={`object-cover ${className}`} />
  }
  const c = tone ?? '#3a2c25'
  if (kind === 'other') {
    return (
      <div data-testid="product-placeholder" role="img" aria-label={alt} className={`absolute inset-0 grid place-items-center ${className}`}>
        <div className="flex h-[70%] w-[34%] flex-col items-center">
          <div className="h-[18%] w-[70%] rounded-t-md bg-tinta" />
          <div className="w-full flex-1 rounded-xl border border-black/[0.06]" style={{ background: `linear-gradient(90deg, ${c}, color-mix(in srgb, ${c} 70%, white) 50%, ${c})` }} />
        </div>
      </div>
    )
  }
  return (
    <div data-testid="product-placeholder" role="img" aria-label={alt} className={`absolute inset-0 grid place-items-center ${className}`}>
      <div
        className="h-[72%] w-[36%] rounded-t-[40px] rounded-b-xl shadow-[inset_-8px_0_14px_rgba(0,0,0,.25)]"
        style={{ background: `repeating-linear-gradient(96deg, ${c} 0 3px, color-mix(in srgb, ${c} 70%, white) 3px 5px, ${c} 5px 8px)` }}
      >
        <div className="mx-auto mt-[28%] h-[10%] w-[115%] -translate-x-[6.5%] rounded bg-white/90" />
      </div>
    </div>
  )
}
