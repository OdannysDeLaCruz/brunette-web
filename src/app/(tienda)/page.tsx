import { FreeDeliveryBar } from '@/components/tienda/FreeDeliveryBar'
import { WholesaleCta } from '@/components/tienda/WholesaleCta'
import { getStoreSettings } from '@/lib/catalog/settings'

export default async function Home() {
  const s = await getStoreSettings()
  return (
    <div className="space-y-4 p-4">
      <FreeDeliveryBar settings={{ mode: s.envio_gratis_modo, threshold: s.envio_gratis_desde }} />
      <WholesaleCta phone={s.whatsapp} message={s.msg_mayoristas} />
    </div>
  )
}
