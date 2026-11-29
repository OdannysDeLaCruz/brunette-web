import { BannerManager } from '@/components/admin/BannerManager'
import { requireAdmin } from '@/lib/admin/auth'

export default async function BannersPage() {
  const { supabase } = await requireAdmin()
  const { data } = await supabase.from('banners').select('id, titulo, subtitulo, sticker, enlace, imagen_url, activo, desde, hasta').order('orden')
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Banners</h1>
      <p className="text-sm text-neutral-500">Si no subes imagen, el banner usa los colores de la marca. Imagen recomendada: horizontal, 1200×675.</p>
      <BannerManager initial={data ?? []} />
    </div>
  )
}
