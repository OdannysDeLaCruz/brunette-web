import type { DeliveryType } from '@/lib/domain/delivery'
import type { PricingProduct, PricingVariant } from '@/lib/domain/pricing'
import type { QtyRules, Unit } from '@/lib/domain/units'

export type CartLineInput = { variantId: string; qty: number; expectedUnitPrice: number; expectedBackorder: boolean }

export type VariantRow = {
  variantId: string
  productId: string
  productName: string
  colorName: string | null
  activo: boolean
  stock: number
  dias_entrega: number | null
  product: PricingProduct
  variant: PricingVariant
  /** venta por peso: mínimo y salto; por defecto 1 unidad */
  rules?: QtyRules
}

export type CartProblemKind = 'not_found' | 'inactive' | 'sold_out' | 'exceeds_stock' | 'price_changed' | 'availability_changed' | 'invalid_qty'
export type CartProblem = { variantId: string; kind: CartProblemKind; maxQty?: number; newPrice?: number; backorderDays?: number | null }

export type PricedItem = {
  variantId: string
  productId: string
  name: string
  colorName: string | null
  unitPrice: number
  qty: number
  /** 'gramo' si se vende por peso (qty en gramos) */
  unit?: Unit
  lineTotal: number
  backorderDays: number | null
}

export type OrderForMessage = {
  codigo: string
  items: PricedItem[]
  subtotal: number
  deliveryType: DeliveryType
  freeDelivery: boolean
  nombre: string
  celular: string
  direccion?: string
  barrio?: string
  municipio?: string
  notas?: string
}

export type CreateOrderInput = {
  lines: CartLineInput[]
  deliveryType: DeliveryType
  nombre: string
  celular: string
  direccion?: string
  barrio?: string
  municipio?: string
  notas?: string
  aceptaDatos: boolean
  idempotencyKey: string
}

export type CreateOrderResult =
  | { ok: true; codigo: string; token: string; whatsappUrl: string }
  | { ok: false; problems?: CartProblem[]; fieldErrors?: Record<string, string>; error?: string }
