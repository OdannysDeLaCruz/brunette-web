import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { slugify, uniqueSlug } from './slug'

export type VariantFormData = {
  id?: string
  nombre_color: string | null
  codigo_color: string | null
  muestra_hex: string | null
  familia_color: string | null
  precio: number | null
  stock: number
  /** stock que tenía al abrir el formulario: solo se escribe stock si el usuario lo cambió (y si nadie lo cambió entretanto) */
  stock_original?: number
  dias_entrega: number | null
  activa: boolean
}

export type ProductFormData = {
  id?: string
  nombre: string
  category_id: string | null
  descripcion: string
  peso_g: number | null
  precio: number
  descuento_pct: number | null
  descuento_desde: string | null
  descuento_hasta: string | null
  nuevo: boolean
  destacado: boolean
  activo: boolean
  /** venta por peso: precio por gramo, stock en gramos */
  unidad?: 'unidad' | 'gramo'
  minimo?: number
  salto?: number
  /** precios del local (POS); null = precio público; undefined = no cambiar */
  precio_peinadora?: number | null
  precio_mayorista?: number | null
  /** false: producto sin colores → una variante oculta con stock/dias_entrega de abajo */
  hasColors: boolean
  stock: number
  stock_original?: number
  dias_entrega: number | null
  variants: VariantFormData[]
}

export type SaveResult = { ok: true; id: string } | { ok: false; errors: Record<string, string> }

const int = (min: number) => z.number().int().min(min)
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable()

const variantSchema = z.object({
  id: z.string().uuid().optional(),
  nombre_color: z.string().trim().max(60).nullable(),
  codigo_color: z.string().trim().max(20).nullable(),
  muestra_hex: z.string().trim().max(20).nullable(),
  familia_color: z.string().trim().max(40).nullable(),
  precio: int(0).nullable(),
  stock: int(0),
  stock_original: int(0).optional(),
  dias_entrega: int(1).nullable(),
  activa: z.boolean(),
})

const productSchema = z.object({
  id: z.string().uuid().optional(),
  nombre: z.string().trim().min(2, 'Escribe el nombre del producto.').max(120),
  category_id: z.string().uuid().nullable(),
  descripcion: z.string().max(4000),
  peso_g: int(1).nullable(),
  precio: int(0),
  descuento_pct: z.number().int().min(0).max(90).nullable(),
  descuento_desde: date,
  descuento_hasta: date,
  nuevo: z.boolean(),
  destacado: z.boolean(),
  activo: z.boolean(),
  unidad: z.enum(['unidad', 'gramo']).optional(),
  minimo: int(1).optional(),
  salto: int(1).optional(),
  precio_peinadora: int(0).nullable().optional(),
  precio_mayorista: int(0).nullable().optional(),
  hasColors: z.boolean(),
  stock: int(0),
  stock_original: int(0).optional(),
  dias_entrega: int(1).nullable(),
  variants: z.array(variantSchema).max(100),
})

const messages: Record<string, string> = {
  nombre: 'Escribe el nombre del producto (mínimo 2 letras).',
  precio: 'El precio debe ser un número entero mayor o igual a 0.',
  stock: 'El stock no puede ser negativo.',
  peso_g: 'El peso debe ser un número mayor que 0.',
  descuento_pct: 'El descuento debe estar entre 0 y 90%.',
  dias_entrega: 'Los días de entrega deben ser 1 o más.',
  variants: 'Revisa los colores: precio, stock y días deben ser números válidos.',
  minimo: 'La cantidad mínima debe ser 1 o más.',
  salto: 'El salto debe ser 1 o más.',
  precio_peinadora: 'El precio peinadora debe ser un número entero (o vacío).',
  precio_mayorista: 'El precio mayorista debe ser un número entero (o vacío).',
}

function zodErrors(e: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {}
  for (const issue of e.issues) {
    const key = String(issue.path[0] ?? 'form')
    out[key] ??= messages[key] ?? issue.message
  }
  return out
}

export async function saveProductCore(client: SupabaseClient, raw: ProductFormData): Promise<SaveResult> {
  const parsed = productSchema.safeParse(raw)
  if (!parsed.success) return { ok: false, errors: zodErrors(parsed.error) }
  const d = parsed.data
  if (d.hasColors && !d.variants.some((v) => v.activa)) return { ok: false, errors: { variants: 'Agrega al menos un color.' } }

  const fields = {
    nombre: d.nombre,
    category_id: d.category_id,
    descripcion: d.descripcion,
    peso_g: d.peso_g,
    precio: d.precio,
    descuento_pct: d.descuento_pct || null,
    descuento_desde: d.descuento_desde,
    descuento_hasta: d.descuento_hasta,
    nuevo: d.nuevo,
    destacado: d.destacado,
    activo: d.activo,
    unidad: d.unidad ?? 'unidad',
    minimo: d.minimo ?? 1,
    salto: d.salto ?? 1,
  }

  let productId = d.id
  if (productId) {
    const { error } = await client.from('products').update(fields).eq('id', productId)
    if (error) return { ok: false, errors: { form: 'No se pudo guardar el producto.' } }
  } else {
    const slug = await uniqueSlug(slugify(d.nombre), async (s) => {
      const { count } = await client.from('products').select('id', { count: 'exact', head: true }).eq('slug', s)
      return (count ?? 0) > 0
    })
    const { data, error } = await client.from('products').insert({ ...fields, slug }).select('id').single()
    if (error || !data) return { ok: false, errors: { form: 'No se pudo crear el producto.' } }
    productId = data.id as string
  }

  // precios del local: tabla privada (el público no la puede leer)
  if (d.precio_peinadora !== undefined || d.precio_mayorista !== undefined) {
    const special: Record<string, unknown> = { product_id: productId }
    if (d.precio_peinadora !== undefined) special.precio_peinadora = d.precio_peinadora
    if (d.precio_mayorista !== undefined) special.precio_mayorista = d.precio_mayorista
    const { error } = await client.from('product_special_prices').upsert(special, { onConflict: 'product_id' })
    if (error) return { ok: false, errors: { form: 'No se pudieron guardar los precios de peinadora y mayorista.' } }
  }

  const { data: existing } = await client.from('product_variants').select('id, oculta').eq('product_id', productId)
  const existingIds = new Set((existing ?? []).map((v) => v.id as string))

  const desired: (VariantFormData & { oculta: boolean })[] = d.hasColors
    ? d.variants.map((v) => ({ ...v, oculta: false }))
    : [
        {
          id: (existing ?? []).find((v) => v.oculta)?.id as string | undefined,
          nombre_color: null,
          codigo_color: null,
          muestra_hex: null,
          familia_color: null,
          precio: null,
          stock: d.stock,
          stock_original: d.stock_original,
          dias_entrega: d.dias_entrega,
          activa: true,
          oculta: true,
        },
      ]

  const kept = new Set<string>()
  for (const [orden, v] of desired.entries()) {
    const row = {
      product_id: productId,
      nombre_color: v.nombre_color || null,
      codigo_color: v.codigo_color || null,
      muestra_hex: v.muestra_hex || null,
      familia_color: v.familia_color || null,
      precio: v.precio,
      stock: v.stock,
      dias_entrega: v.dias_entrega,
      activa: v.activa,
      oculta: v.oculta,
      orden,
    }
    if (v.id && existingIds.has(v.id)) {
      kept.add(v.id)
      const errKey = v.oculta ? 'stock' : 'variants'
      const { stock, ...rest } = row
      if (v.stock_original !== undefined && stock === v.stock_original) {
        // stock sin tocar: no se pisa lo que haya cambiado entretanto (p. ej. un pedido confirmado)
        const { error } = await client.from('product_variants').update(rest).eq('id', v.id)
        if (error) return { ok: false, errors: { [errKey]: 'No se pudo guardar un color.' } }
      } else {
        let q = client.from('product_variants').update(row).eq('id', v.id)
        if (v.stock_original !== undefined) q = q.eq('stock', v.stock_original)
        const { data: upd, error } = await q.select('id')
        if (error) return { ok: false, errors: { [errKey]: 'No se pudo guardar un color.' } }
        if (!upd?.length) {
          const { data: now } = await client.from('product_variants').select('stock').eq('id', v.id).single()
          const label = v.oculta ? 'este producto' : v.codigo_color || v.nombre_color || 'un color'
          return { ok: false, errors: { [errKey]: `El stock de ${label} cambió mientras editabas (ahora hay ${now?.stock ?? '?'}). Recarga la página y vuelve a intentarlo.` } }
        }
      }
    } else {
      const { error } = await client.from('product_variants').insert(row)
      if (error) return { ok: false, errors: { variants: 'No se pudo crear un color.' } }
    }
  }

  // nunca se borran variantes (el historial de pedidos las referencia): se desactivan
  const removed = [...existingIds].filter((id) => !kept.has(id))
  if (removed.length) await client.from('product_variants').update({ activa: false }).in('id', removed)

  return { ok: true, id: productId }
}

const quickSchema = z.object({ stock: int(0).optional(), precio: int(0).nullable().optional() })

export async function quickUpdateVariantCore(
  client: SupabaseClient,
  variantId: string,
  patch: { stock?: number; precio?: number | null },
): Promise<{ ok: boolean; error?: string }> {
  const parsed = quickSchema.safeParse(patch)
  if (!parsed.success) return { ok: false, error: 'Valor inválido: usa números enteros desde 0.' }
  const { error } = await client.from('product_variants').update(parsed.data).eq('id', variantId)
  return error ? { ok: false, error: 'No se pudo guardar.' } : { ok: true }
}

export type CategoryFormData = { id?: string; nombre: string; imagen_url: string | null; activa: boolean }

export async function saveCategoryCore(client: SupabaseClient, d: CategoryFormData): Promise<SaveResult> {
  const nombre = d.nombre.trim()
  if (nombre.length < 2) return { ok: false, errors: { nombre: 'Escribe el nombre de la categoría.' } }
  if (d.id) {
    const { error } = await client.from('categories').update({ nombre, imagen_url: d.imagen_url, activa: d.activa }).eq('id', d.id)
    return error ? { ok: false, errors: { form: 'No se pudo guardar.' } } : { ok: true, id: d.id }
  }
  const slug = await uniqueSlug(slugify(nombre), async (s) => {
    const { count } = await client.from('categories').select('id', { count: 'exact', head: true }).eq('slug', s)
    return (count ?? 0) > 0
  })
  const { count } = await client.from('categories').select('id', { count: 'exact', head: true })
  const { data, error } = await client.from('categories').insert({ nombre, slug, imagen_url: d.imagen_url, activa: d.activa, orden: (count ?? 0) + 1 }).select('id').single()
  return error || !data ? { ok: false, errors: { form: 'No se pudo crear.' } } : { ok: true, id: data.id as string }
}
