import type { Price } from '@/lib/domain/pricing'
import type { Unit } from '@/lib/domain/units'

export type VariantSummary = {
  id: string
  /** etiqueta corta (1B, 27…) o null si es variante única oculta */
  label: string | null
  colorName: string | null
  swatchHex: string | null
  familia: string | null
  stock: number
  dias_entrega: number | null
  finalPrice: number
}

export type ProductSummary = {
  id: string
  slug: string
  name: string
  categoryName: string | null
  categorySlug: string | null
  imageUrl: string | null
  nuevo: boolean
  price: Price & { desde: boolean }
  variants: VariantSummary[]
  /** venta por peso: precio y stock por gramo; cantidades con mínimo y salto */
  unit?: Unit
  min?: number
  step?: number
}

export type DetailVariant = {
  id: string
  label: string | null
  colorName: string | null
  swatchHex: string | null
  stock: number
  dias_entrega: number | null
  finalPrice: number
  originalPrice: number
  images: string[]
}

export type ProductDetailData = {
  id: string
  slug: string
  name: string
  categoryName: string | null
  categorySlug: string | null
  descripcion: string
  peso_g: number | null
  pct: number
  /** false = variante única oculta: no se muestra selector */
  hasColors: boolean
  unit?: Unit
  min?: number
  step?: number
  /** fotos generales (sin variante) */
  images: string[]
  variants: DetailVariant[]
  related?: ProductSummary[]
}

export type CatalogFilter = {
  categorySlug?: string
  familia?: string
  disponibleHoy?: boolean
  enDescuento?: boolean
  orden?: 'relevancia' | 'precio_asc' | 'precio_desc' | 'nuevos'
  q?: string
}

export type Banner = {
  id: string
  imagen_url: string | null
  titulo: string
  subtitulo: string
  sticker: string | null
  enlace: string | null
}

export type Category = { id: string; nombre: string; slug: string; imagen_url: string | null }

export type HomeData = {
  banners: Banner[]
  categories: Category[]
  enDescuento: ProductSummary[]
  nuevos: ProductSummary[]
  destacados: ProductSummary[]
}
