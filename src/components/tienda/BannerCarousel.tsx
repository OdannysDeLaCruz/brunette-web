import Image from 'next/image'
import Link from 'next/link'
import type { Banner } from '@/lib/catalog/types'

const looks = [
  { bg: 'bg-fucsia text-white', blob: 'bg-amarillo', sticker: 'bg-tinta text-amarillo' },
  { bg: 'bg-tinta text-crema', blob: 'bg-fucsia', sticker: 'bg-amarillo text-tinta' },
  { bg: 'bg-amarillo text-tinta', blob: 'bg-fucsia', sticker: 'bg-tinta text-amarillo' },
]

function Slide({ b, i }: { b: Banner; i: number }) {
  const look = looks[i % looks.length]
  const body = (
    <div className={`relative h-44 overflow-hidden rounded-pop-lg border-2 border-tinta p-5 shadow-pop ${look.bg}`}>
      {b.imagen_url ? (
        <Image src={b.imagen_url} alt="" fill sizes="(max-width: 640px) 90vw, 480px" className="object-cover" priority={i === 0} />
      ) : (
        <>
          <div className={`absolute -right-10 -top-10 size-44 rounded-full ${look.blob}`} />
          <div className="absolute -bottom-6 right-16 size-16 rotate-12 rounded-2xl border-2 border-tinta bg-crema/90" />
        </>
      )}
      <div className="relative flex h-full max-w-[70%] flex-col justify-end">
        {b.sticker && (
          <span className={`mb-2 w-fit -rotate-3 rounded-full px-2.5 py-0.5 font-display text-xs font-extrabold ${look.sticker}`}>{b.sticker}</span>
        )}
        <h2 className="font-display text-[28px] font-extrabold leading-[0.95] tracking-tighter">{b.titulo}</h2>
        {b.subtitulo && <p className="mt-1.5 text-sm font-medium opacity-90">{b.subtitulo}</p>}
      </div>
    </div>
  )
  return (
    <li className="w-[88%] shrink-0 snap-center sm:w-[60%] lg:w-[48%]">
      {b.enlace ? <Link href={b.enlace} aria-label={b.titulo}>{body}</Link> : body}
    </li>
  )
}

export function BannerCarousel({ banners }: { banners: Banner[] }) {
  if (!banners.length) return null
  return (
    <section aria-label="Promociones">
      <ul className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2">
        {banners.map((b, i) => (
          <Slide key={b.id} b={b} i={i} />
        ))}
      </ul>
    </section>
  )
}
