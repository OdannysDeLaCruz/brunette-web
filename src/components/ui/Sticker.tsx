import type { ReactNode } from 'react'

const tones = {
  amarillo: 'bg-rojo text-white',
  fucsia: 'bg-fucsia text-white',
  tinta: 'bg-tinta text-white',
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
      className={`inline-block rounded-md px-1.5 py-0.5 text-[11px] font-bold leading-4 ${tones[tone]} ${className}`}
      style={{ transform: `rotate(${rotate}deg)` }}
    >
      {children}
    </span>
  )
}
