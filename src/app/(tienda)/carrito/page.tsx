import type { Metadata } from 'next'
import { CartView } from '@/components/tienda/CartView'
import { getStoreSettings } from '@/lib/catalog/settings'

export const metadata: Metadata = { title: 'Tu carrito', robots: { index: false } }

export default async function CarritoPage() {
  const s = await getStoreSettings()
  return (
    <div className="pb-6">
      <h1 className="px-4 pb-4 pt-4 font-display text-3xl font-extrabold tracking-tighter">Tu carrito</h1>
      <CartView
        store={{
          direccion: s.direccion,
          horario: s.horario,
          maps_url: s.maps_url,
          envio_gratis_modo: s.envio_gratis_modo,
          envio_gratis_desde: s.envio_gratis_desde,
        }}
      />
    </div>
  )
}
