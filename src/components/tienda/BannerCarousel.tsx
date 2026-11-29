import Image from 'next/image'
import Link from 'next/link'
import type { Banner } from '@/lib/catalog/types'

const gradients = ['from-[#7b2cff] to-[#c13cff]', 'from-[#1f1147] to-[#7b2cff]', 'from-[#ff4d6d] to-[#ff8a5b]']

function Slide({ b, i }: { b: Banner; i: number }) {
  const body = (
    <div className={`relative h-36 overflow-hidden rounded-[20px] bg-gradient-to-br p-4 text-white ${gradients[i % gradients.length]}`}>
      {b.imagen_url && <Image src={b.imagen_url} alt="" fill sizes="(max-width: 640px) 90vw, 480px" className="object-cover" priority={i === 0} />}
      {!b.imagen_url && <div className="absolute -bottom-10 -right-6 size-36 rounded-full bg-white/15" />}
      <div className="relative flex h-full max-w-[68%] flex-col justify-center">
        {b.sticker && <span className="mb-1.5 w-fit rounded-md bg-white/20 px-2 py-0.5 text-[11px] font-semibold">{b.sticker}</span>}
        <h2 className="text-xl font-bold leading-tight tracking-tight">{b.titulo}</h2>
        {b.subtitulo && <p className="mt-1 text-xs opacity-85">{b.subtitulo}</p>}
      </div>
    </div>
  )
  return (
    <li className="w-[88%] shrink-0 snap-center sm:w-[60%] lg:w-[48%]">
      {b.enlace ? (
        <Link href={b.enlace} aria-label={b.titulo}>
          {body}
        </Link>
      ) : (
        body
      )}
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
