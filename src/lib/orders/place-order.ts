import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { variantLabel } from '@/lib/catalog/color'
import { freeDeliveryStatus } from '@/lib/domain/delivery'
import { normalizeColombianMobile } from '@/lib/domain/phone'
import type { Unit } from '@/lib/domain/units'
import type { RateLimiter } from '@/lib/rate-limit'
import type { Database } from '@/lib/supabase/types'
import { buildWhatsAppMessage, whatsappUrl } from './message'
import type { CreateOrderInput, CreateOrderResult, VariantRow } from './types'
import { validateCart } from './validate-cart'

type Deps = { supabase: SupabaseClient<Database>; now: Date; ip: string; limiter: RateLimiter }

const schema = z.object({
  lines: z.array(z.object({ variantId: z.string().uuid(), qty: z.number().int().positive(), expectedUnitPrice: z.number().nonnegative(), expectedBackorder: z.boolean() })).min(1).max(100),
  deliveryType: z.enum(['domicilio', 'recogida', 'corregimiento']),
  nombre: z.string().trim().max(80),
  celular: z.string().max(30),
  direccion: z.string().trim().max(200).optional(),
  barrio: z.string().trim().max(80).optional(),
  municipio: z.string().trim().max(80).optional(),
  notas: z.string().trim().max(500).optional(),
  aceptaDatos: z.boolean(),
  idempotencyKey: z.string().min(8).max(64),
})

function fieldErrors(i: z.infer<typeof schema>, celular: string | null): Record<string, string> {
  const e: Record<string, string> = {}
  if (i.nombre.length < 2) e.nombre = 'Escribe tu nombre.'
  if (!celular) e.celular = 'Escribe un celular válido de 10 dígitos (ej. 300 123 4567).'
  if (i.deliveryType !== 'recogida' && !i.direccion) e.direccion = 'Escribe la dirección de entrega.'
  if (i.deliveryType === 'corregimiento' && !i.municipio) e.municipio = 'Escribe el municipio o corregimiento.'
  if (!i.aceptaDatos) e.aceptaDatos = 'Debes autorizar el tratamiento de tus datos para continuar.'
  return e
}

export async function placeOrder(raw: CreateOrderInput, deps: Deps): Promise<CreateOrderResult> {
  const parsed = schema.safeParse(raw)
  if (!parsed.success) return { ok: false, error: 'Revisa tu pedido e inténtalo de nuevo.' }
  const input = parsed.data
  const celular = normalizeColombianMobile(input.celular)
  const errors = fieldErrors(input, celular)
  if (Object.keys(errors).length) return { ok: false, fieldErrors: errors }

  if (!deps.limiter.hit(`ip:${deps.ip}`) || !deps.limiter.hit(`cel:${celular}`)) {
    return { ok: false, error: 'Hiciste muchos pedidos seguidos. Intenta de nuevo en unos minutos.' }
  }

  const ids = input.lines.map((l) => l.variantId)
  const { data: variants, error } = await deps.supabase
    .from('product_variants')
    .select('id, product_id, nombre_color, codigo_color, oculta, precio, stock, dias_entrega, activa, products(nombre, precio, descuento_pct, descuento_desde, descuento_hasta, activo, unidad, minimo, salto)')
    .in('id', ids)
  if (error) return { ok: false, error: 'No pudimos revisar tu pedido. Intenta de nuevo.' }

  const rows: VariantRow[] = (variants ?? []).flatMap((v) => {
    const p = v.products
    if (!p) return []
    return [
      {
        variantId: v.id,
        productId: v.product_id,
        productName: p.nombre,
        colorName: variantLabel(v),
        activo: v.activa && p.activo,
        stock: v.stock,
        dias_entrega: v.dias_entrega,
        product: { precio: p.precio, descuento_pct: p.descuento_pct, descuento_desde: p.descuento_desde, descuento_hasta: p.descuento_hasta, unidad: p.unidad as Unit },
        variant: { precio: v.precio },
        rules: { unit: p.unidad as Unit, min: p.minimo, step: p.salto },
      },
    ]
  })

  const result = validateCart(input.lines, rows, deps.now)
  if (!result.ok) return { ok: false, problems: result.problems }

  const { data: settings } = await deps.supabase.from('store_settings').select('whatsapp, envio_gratis_modo, envio_gratis_desde').eq('id', 1).single()
  if (!settings?.whatsapp) return { ok: false, error: 'La tienda aún no tiene WhatsApp configurado.' }
  const free = input.deliveryType === 'domicilio' && freeDeliveryStatus({ mode: settings.envio_gratis_modo, threshold: settings.envio_gratis_desde }, result.subtotal).applies

  const isPickup = input.deliveryType === 'recogida'
  const payload = {
    idempotency_key: input.idempotencyKey,
    nombre: input.nombre,
    celular,
    tipo_entrega: input.deliveryType,
    direccion: isPickup ? '' : input.direccion,
    barrio: input.deliveryType === 'domicilio' ? input.barrio : '',
    municipio: input.deliveryType === 'corregimiento' ? input.municipio : '',
    notas: input.notas,
    subtotal: result.subtotal,
    envio_gratis: free,
    items: result.items.map((i) => ({
      product_id: i.productId,
      variant_id: i.variantId,
      nombre: i.name,
      color: i.colorName ?? '',
      precio_unitario: i.unitPrice,
      cantidad: i.qty,
      unidad: i.unit ?? 'unidad',
      bajo_pedido: i.backorderDays != null,
      dias_entrega: i.backorderDays ?? '',
    })),
  }
  const { data: created, error: e2 } = await deps.supabase.rpc('create_order', { payload })
  if (e2 || !created?.[0]) return { ok: false, error: 'No pudimos crear tu pedido. Intenta de nuevo.' }
  const { codigo, token } = created[0]

  const text = buildWhatsAppMessage({
    codigo,
    items: result.items,
    subtotal: result.subtotal,
    deliveryType: input.deliveryType,
    freeDelivery: free,
    nombre: input.nombre,
    celular: celular!,
    direccion: isPickup ? undefined : input.direccion,
    barrio: input.deliveryType === 'domicilio' ? input.barrio : undefined,
    municipio: input.municipio,
    notas: input.notas,
  })
  return { ok: true, codigo, token, whatsappUrl: whatsappUrl(settings.whatsapp, text) }
}
