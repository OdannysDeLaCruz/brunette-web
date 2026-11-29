import type { ButtonHTMLAttributes } from 'react'

const variants = {
  primary: 'bg-fucsia text-white',
  accent: 'bg-amarillo text-tinta',
  dark: 'bg-tinta text-white',
} as const
const sizes = { md: 'h-11 px-4 text-sm', lg: 'h-13 px-6 text-base' } as const

export function PopButton({
  variant = 'primary',
  size = 'md',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof variants; size?: keyof typeof sizes }) {
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-2 rounded-pop font-display font-extrabold tracking-tight transition active:translate-x-px active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${sizes[size]} ${className}`}
    />
  )
}
