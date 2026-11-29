import type { CsvRow, RowError } from './columns'

export type ExistingCatalog = {
  categories: { id: string; nombre: string }[]
  products: {
    id: string
    nombre: string
    categoryName: string | null
    descripcion: string
    peso_g: number | null
    precio: number
    descuento_pct: number | null
    activo: boolean
    nuevo: boolean
    destacado: boolean
    unidad: 'unidad' | 'gramo'
    minimo: number
    salto: number
    precio_peinadora: number | null
    precio_mayorista: number | null
  }[]
  variants: {
    id: string
    product_id: string
    nombre_color: string | null
    codigo_color: string | null
    muestra_hex: string | null
    familia_color: string | null
    precio: number | null
    stock: number
    dias_entrega: number | null
    oculta: boolean
    /** costo promedio actual (null = sin costo) */
    costo: number | null
  }[]
  images: { product_id: string; variant_id: string | null; url: string }[]
}

type ProductFields = {
  nombre: string
  category: string | null
  descripcion: string
  peso_g: number | null
  precio: number
  descuento_pct: number | null
  activo: boolean
  nuevo: boolean
  destacado: boolean
  unidad: 'unidad' | 'gramo'
  minimo: number
  salto: number
  precio_peinadora: number | null
  precio_mayorista: number | null
}
type VariantFields = {
  nombre_color: string | null
  codigo_color: string | null
  muestra_hex: string | null
  familia_color: string | null
  precio: number | null
  stock: number
  dias_entrega: number | null
}

export type NewProduct = ProductFields & { key: string; hasColors: boolean }
export type ProductPatch = { id: string; changes: Partial<ProductFields> }
export type NewVariant = VariantFields & { key: string; productKey?: string; productId?: string; oculta: boolean; costo: number | null }
export type CostChange = { variantId: string; from: number | null; to: number }
export type VariantPatch = { id: string; changes: Partial<VariantFields> }
export type ImageTarget = { target: 'variant' | 'product'; key: string; urls: string[] }

export type ImportPlan = {
  productCreates: NewProduct[]
  productUpdates: ProductPatch[]
  variantCreates: NewVariant[]
  variantUpdates: VariantPatch[]
  newCategories: string[]
  imageUrls: ImageTarget[]
  /** revalorizaciones: el costo del archivo reemplaza el costo promedio */
  costChanges: CostChange[]
  errors: RowError[]
}

const norm = (s: string | null | undefined) => (s ?? '').trim().toLowerCase()
const colorKey = (r: { codigo_color?: string | null; nombre_color?: string | null; color_codigo?: string | null; color_nombre?: string | null }) =>
  norm(r.codigo_color ?? r.color_codigo) || norm(r.nombre_color ?? r.color_nombre)

function diff<T extends Record<string, unknown>>(current: T, next: Partial<T>): Partial<T> {
  const out: Partial<T> = {}
  for (const k of Object.keys(next) as (keyof T)[]) {
    if (next[k] !== undefined && next[k] !== current[k]) out[k] = next[k]
  }
  return out
}

/** Campos de producto que trae la fila (los vacíos obligatorios se ignoran; los opcionales vacíos limpian). */
function productFieldsFrom(r: CsvRow): Partial<ProductFields> {
  const f: Partial<ProductFields> = {
    nombre: r.producto,
    category: r.categoria,
    descripcion: r.descripcion ?? '',
    peso_g: r.peso_g,
    descuento_pct: r.descuento_pct || null,
  }
  if (r.precio != null) f.precio = r.precio
  if (r.activo != null) f.activo = r.activo
  if (r.nuevo != null) f.nuevo = r.nuevo
  if (r.destacado != null) f.destacado = r.destacado
  if (r.unidad != null) f.unidad = r.unidad
  if (r.minimo != null) f.minimo = r.minimo
  if (r.salto != null) f.salto = r.salto
  if (r.precio_peinadora !== undefined) f.precio_peinadora = r.precio_peinadora
  if (r.precio_mayorista !== undefined) f.precio_mayorista = r.precio_mayorista
  return f
}

function variantFieldsFrom(r: CsvRow): Partial<VariantFields> {
  const f: Partial<VariantFields> = {
    nombre_color: r.color_nombre,
    codigo_color: r.color_codigo,
    muestra_hex: r.color_hex,
    familia_color: r.familia_color,
    precio: r.precio_color,
    dias_entrega: r.dias_entrega || null,
  }
  if (r.stock != null) f.stock = r.stock
  return f
}

export function planImport(rows: CsvRow[], existing: ExistingCatalog): ImportPlan {
  const plan: ImportPlan = { productCreates: [], productUpdates: [], variantCreates: [], variantUpdates: [], newCategories: [], imageUrls: [], costChanges: [], errors: [] }
  const productsById = new Map(existing.products.map((p) => [p.id, p]))
  const productsByName = new Map(existing.products.map((p) => [norm(p.nombre), p]))
  const variantsById = new Map(existing.variants.map((v) => [v.id, v]))
  const knownCats = new Set(existing.categories.map((c) => norm(c.nombre)))
  const storedImages = new Set(existing.images.map((i) => `${i.variant_id ?? `p:${i.product_id}`}|${i.url}`))

  const seenProductUpdate = new Set<string>()
  const newProducts = new Map<string, NewProduct>()
  const seenNewVariant = new Set<string>()

  const addImages = (target: 'variant' | 'product', key: string, storeKey: string | null, urls: string[]) => {
    const fresh = urls.filter((u) => !storeKey || !storedImages.has(`${storeKey}|${u}`))
    if (fresh.length) plan.imageUrls.push({ target, key, urls: fresh })
  }

  for (const r of rows) {
    if (r.categoria && !knownCats.has(norm(r.categoria))) {
      knownCats.add(norm(r.categoria))
      plan.newCategories.push(r.categoria)
    }
    const hasColor = !!(r.color_codigo || r.color_nombre)

    // ---- filas con IDs: actualizan ----
    if (r.producto_id) {
      const p = productsById.get(r.producto_id)
      if (!p) {
        plan.errors.push({ row: r.row, message: `producto_id “${r.producto_id}” no existe.` })
        continue
      }
      if (!seenProductUpdate.has(p.id)) {
        seenProductUpdate.add(p.id)
        const changes = diff({ ...p, category: p.categoryName } as unknown as ProductFields, productFieldsFrom(r))
        if (Object.keys(changes).length) plan.productUpdates.push({ id: p.id, changes })
      }
      if (r.variante_id) {
        const v = variantsById.get(r.variante_id)
        if (!v || v.product_id !== p.id) {
          plan.errors.push({ row: r.row, message: `variante_id “${r.variante_id}” no pertenece a ese producto.` })
          continue
        }
        const changes = diff(v as unknown as VariantFields, v.oculta ? { stock: r.stock ?? undefined, dias_entrega: r.dias_entrega || null } : variantFieldsFrom(r))
        if (Object.keys(changes).length) plan.variantUpdates.push({ id: v.id, changes })
        if (r.costo != null && r.costo !== v.costo) plan.costChanges.push({ variantId: v.id, from: v.costo, to: r.costo })
        if (v.oculta) addImages('product', p.id, `p:${p.id}`, r.imagenes)
        else addImages('variant', v.id, v.id, r.imagenes)
      } else {
        const key = `${p.id}::${colorKey(r)}`
        if (!hasColor || existing.variants.some((v) => v.product_id === p.id && colorKey(v) === colorKey(r)) || seenNewVariant.has(key)) {
          plan.errors.push({ row: r.row, message: `Ese color ya existe en ${p.nombre}: usa su variante_id.` })
          continue
        }
        seenNewVariant.add(key)
        plan.variantCreates.push({ ...(variantFieldsFrom(r) as VariantFields), stock: r.stock ?? 0, costo: r.costo, key, productId: p.id, oculta: false })
        addImages('variant', key, null, r.imagenes)
      }
      continue
    }

    // ---- filas sin IDs: crean ----
    const existingProduct = productsByName.get(norm(r.producto))
    if (existingProduct) {
      const clash = existing.variants.some((v) => v.product_id === existingProduct.id && (v.oculta ? !hasColor : colorKey(v) === colorKey(r)))
      const label = [existingProduct.nombre, r.color_codigo ?? r.color_nombre].filter(Boolean).join(' ')
      if (clash || !hasColor) {
        plan.errors.push({ row: r.row, message: `${label} ya existe: exporta el catálogo para obtener los IDs y edita esa fila.` })
        continue
      }
      const key = `${existingProduct.id}::${colorKey(r)}`
      if (seenNewVariant.has(key)) {
        plan.errors.push({ row: r.row, message: `Color repetido en el archivo: ${label}.` })
        continue
      }
      seenNewVariant.add(key)
      plan.variantCreates.push({ ...(variantFieldsFrom(r) as VariantFields), stock: r.stock ?? 0, costo: r.costo, key, productId: existingProduct.id, oculta: false })
      addImages('variant', key, null, r.imagenes)
      continue
    }

    const pKey = norm(r.producto)
    let np = newProducts.get(pKey)
    if (!np) {
      if (r.precio == null) {
        plan.errors.push({ row: r.row, message: `Falta el precio para crear “${r.producto}”.` })
        continue
      }
      const f = productFieldsFrom(r)
      np = {
        key: pKey,
        nombre: r.producto,
        category: r.categoria,
        descripcion: f.descripcion ?? '',
        peso_g: r.peso_g,
        precio: r.precio,
        descuento_pct: f.descuento_pct ?? null,
        activo: r.activo ?? true,
        nuevo: r.nuevo ?? false,
        destacado: r.destacado ?? false,
        unidad: r.unidad ?? 'unidad',
        minimo: r.minimo || 1,
        salto: r.salto || 1,
        precio_peinadora: r.precio_peinadora ?? null,
        precio_mayorista: r.precio_mayorista ?? null,
        hasColors: hasColor,
      }
      newProducts.set(pKey, np)
      plan.productCreates.push(np)
    } else if (!np.hasColors || !hasColor) {
      plan.errors.push({ row: r.row, message: `“${r.producto}” aparece varias veces: cada fila debe ser un color distinto.` })
      continue
    }
    const vKey = `${pKey}::${colorKey(r)}`
    if (seenNewVariant.has(vKey)) {
      plan.errors.push({ row: r.row, message: `Color repetido en el archivo para “${r.producto}”.` })
      continue
    }
    seenNewVariant.add(vKey)
    plan.variantCreates.push({
      ...(variantFieldsFrom(r) as VariantFields),
      stock: r.stock ?? 0,
      costo: r.costo,
      key: vKey,
      productKey: pKey,
      oculta: !hasColor,
    })
    if (hasColor) addImages('variant', vKey, null, r.imagenes)
    else addImages('product', pKey, null, r.imagenes)
  }

  return plan
}

/** Cambios de stock del archivo, para que el admin los vea antes de aplicar (el stock del CSV reemplaza el actual). */
export function describeStockChanges(plan: ImportPlan, existing: ExistingCatalog): { label: string; from: number; to: number }[] {
  const variants = new Map(existing.variants.map((v) => [v.id, v]))
  const products = new Map(existing.products.map((p) => [p.id, p]))
  return plan.variantUpdates.flatMap((u) => {
    const v = variants.get(u.id)
    if (!v || u.changes.stock === undefined) return []
    const name = products.get(v.product_id)?.nombre ?? ''
    const color = v.oculta ? null : v.codigo_color || v.nombre_color
    return [{ label: [name, color].filter(Boolean).join(' · '), from: v.stock, to: u.changes.stock }]
  })
}

/** Cambios de costo del archivo (revalorizaciones), con nombre legible para la vista previa. */
export function describeCostChanges(plan: ImportPlan, existing: ExistingCatalog): { label: string; from: number | null; to: number }[] {
  const variants = new Map(existing.variants.map((v) => [v.id, v]))
  const products = new Map(existing.products.map((p) => [p.id, p]))
  return plan.costChanges.map((ch) => {
    const v = variants.get(ch.variantId)
    const name = v ? (products.get(v.product_id)?.nombre ?? '') : ''
    const color = v && !v.oculta ? v.codigo_color || v.nombre_color : null
    return { label: [name, color].filter(Boolean).join(' · '), from: ch.from, to: ch.to }
  })
}
