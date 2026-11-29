import { BannerCarousel } from '@/components/tienda/BannerCarousel'
import { CategoryGrid } from '@/components/tienda/CategoryGrid'
import { FreeDeliveryBar } from '@/components/tienda/FreeDeliveryBar'
import { ProductRail } from '@/components/tienda/ProductRail'
import { WholesaleCta } from '@/components/tienda/WholesaleCta'
import { getHomeData } from '@/lib/catalog/queries'
import { getStoreSettings } from '@/lib/catalog/settings'

export default async function Home() {
  const [s, home] = await Promise.all([getStoreSettings(), getHomeData()])
  return (
    <div className="pb-4 pt-3">
      <FreeDeliveryBar settings={{ mode: s.envio_gratis_modo, threshold: s.envio_gratis_desde }} className="mx-4 mb-4" />
      <BannerCarousel banners={home.banners} />
      <div className="mt-5">
        <CategoryGrid categories={home.categories} />
      </div>
      <ProductRail title="Lo que está pegando 🔥" products={home.destacados} href="/buscar?orden=relevancia" />
      <ProductRail title="En descuento" products={home.enDescuento} href="/buscar?descuento=1" />
      <ProductRail title="Nuevos" products={home.nuevos} href="/buscar?orden=nuevos" />
      <div className="mt-8 px-4">
        <WholesaleCta phone={s.whatsapp} message={s.msg_mayoristas} />
      </div>
    </div>
  )
}
