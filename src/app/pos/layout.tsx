import type { Metadata, Viewport } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import { signOut } from '@/app/admin/(protegido)/actions'
import { requireStaff } from '@/lib/admin/auth'

export const metadata: Metadata = { title: 'POS', robots: { index: false } }
export const viewport: Viewport = { themeColor: '#111111' }

async function Bar() {
  const { nombre, rol } = await requireStaff()
  return (
    <header className="sticky top-0 z-30 border-b border-black/10 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-2.5">
        <Link href="/pos" className="text-lg font-black tracking-tight">
          POS
        </Link>
        <Link href="/pos/caja" className="rounded-full bg-suave px-3 py-1 text-sm font-semibold">
          Caja
        </Link>
        <span className="ml-auto truncate text-sm text-gris">{nombre}</span>
        {rol === 'admin' && (
          <Link href="/admin" className="text-sm font-semibold">
            Admin
          </Link>
        )}
        <form action={signOut}>
          <button className="text-sm text-gris">Salir</button>
        </form>
      </div>
    </header>
  )
}

export default function PosLayout({ children }: LayoutProps<'/pos'>) {
  return (
    <div className="min-h-dvh bg-white font-body text-tinta">
      <Suspense fallback={<div className="h-12 border-b border-black/10" />}>
        <Bar />
      </Suspense>
      <main className="mx-auto max-w-3xl px-4 py-4">
        <Suspense fallback={<p className="text-sm text-gris">Cargando…</p>}>{children}</Suspense>
      </main>
    </div>
  )
}
