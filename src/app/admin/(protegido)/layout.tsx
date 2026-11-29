import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import { requireAdmin } from '@/lib/admin/auth'
import { signOut } from './actions'

export const metadata: Metadata = { title: 'Admin', robots: { index: false } }

const nav = [
  ['/admin', 'Panel'],
  ['/admin/pedidos', 'Pedidos'],
  ['/admin/productos', 'Productos'],
  ['/admin/inventario', 'Inventario'],
  ['/admin/caja', 'Caja'],
  ['/admin/reportes', 'Reportes'],
  ['/admin/categorias', 'Categorías'],
  ['/admin/importar', 'Importar CSV'],
  ['/admin/banners', 'Banners'],
  ['/admin/equipo', 'Equipo'],
  ['/admin/ajustes', 'Ajustes'],
] as const

async function Gate({ children }: { children: React.ReactNode }) {
  await requireAdmin()
  return <>{children}</>
}

export default function AdminLayout({ children }: LayoutProps<'/admin'>) {
  return (
    <div className="min-h-dvh bg-neutral-50 font-body text-neutral-900">
      <header className="sticky top-0 z-20 border-b border-black/10 bg-white">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3">
          <Link href="/admin" className="font-bold">
            Admin
          </Link>
          <nav className="no-scrollbar flex flex-1 gap-1 overflow-x-auto text-sm">
            {nav.map(([href, label]) => (
              <Link key={href} href={href} className="shrink-0 rounded-lg px-3 py-1.5 hover:bg-neutral-100">
                {label}
              </Link>
            ))}
          </nav>
          <Link href="/pos" className="hidden shrink-0 rounded-lg bg-neutral-900 px-3 py-1.5 text-sm font-semibold text-white sm:block">
            Abrir POS
          </Link>
          <Link href="/" target="_blank" className="hidden text-sm text-neutral-500 sm:block">
            Ver tienda ↗
          </Link>
          <form action={signOut}>
            <button className="text-sm text-neutral-500">Salir</button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">
        <Suspense fallback={<p className="text-sm text-neutral-500">Cargando…</p>}>
          <Gate>{children}</Gate>
        </Suspense>
      </main>
    </div>
  )
}
