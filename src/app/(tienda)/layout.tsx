import { Footer } from '@/components/tienda/Footer'
import { Header } from '@/components/tienda/Header'
import { Toaster } from '@/components/tienda/Toaster'
import { getStoreSettings } from '@/lib/catalog/settings'

export default async function TiendaLayout({ children }: LayoutProps<'/'>) {
  const s = await getStoreSettings()
  return (
    <>
      <Header storeName={s.nombre_tienda} />
      <main className="mx-auto max-w-5xl">{children}</main>
      <Footer s={s} />
      <Toaster />
    </>
  )
}
