import type { ReactNode } from 'react'

const tones = {
  amarillo: 'bg-amarillo text-tinta',
  fucsia: 'bg-fucsia text-white',
  tinta: 'bg-tinta text-amarillo',
} as const

export function Sticker({
  tone = 'amarillo',
  rotate = -4,
  className = '',
  children,
}: {
  tone?: keyof typeof tones
  rotate?: number
  className?: string
  children: ReactNode
}) {
  return (
    <span
      className={`inline-block rounded-full px-2.5 py-0.5 font-display text-xs font-extrabold leading-5 ${tones[tone]} ${className}`}
      style={{ transform: `rotate(${rotate}deg)` }}
    >
      {children}
    </span>
  )
}
