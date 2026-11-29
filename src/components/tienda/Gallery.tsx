'use client'

import { useState } from 'react'
import { ProductImage } from './ProductImage'

export function Gallery({ images, alt, tone, kind }: { images: string[]; alt: string; tone: string | null; kind: 'hair' | 'other' }) {
  const [index, setIndex] = useState(0)
  return (
    <div data-testid="gallery" className="relative h-full">
      {images.length ? (
        <ul
          className="no-scrollbar flex h-full snap-x snap-mandatory overflow-x-auto"
          onScroll={(e) => {
            const el = e.currentTarget
            setIndex(Math.round(el.scrollLeft / el.clientWidth))
          }}
        >
          {images.map((src, i) => (
            <li key={src} className="relative h-full w-full shrink-0 snap-center">
              <ProductImage src={src} alt={`${alt} — foto ${i + 1}`} sizes="(max-width: 640px) 100vw, 520px" priority={i === 0} />
            </li>
          ))}
        </ul>
      ) : (
        <ProductImage src={null} alt={alt} tone={tone} kind={kind} />
      )}
      {images.length > 1 && (
        <div className="absolute inset-x-0 bottom-4 flex justify-center gap-1.5" aria-hidden>
          {images.map((src, i) => (
            <span key={src} className={`h-1.5 rounded-full transition-all ${i === index ? 'w-5 bg-tinta' : 'w-1.5 bg-tinta/30'}`} />
          ))}
        </div>
      )}
    </div>
  )
}
