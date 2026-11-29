'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { saveProduct } from '@/app/admin/(protegido)/productos/actions'
import type { ProductFormData } from '@/lib/admin/products'
import { formatCOP } from '@/lib/domain/money'
import { Button, Card, Field, Input, Select, Textarea, numOrNull } from './ui'
import { VariantEditor } from './VariantEditor'

export const emptyProduct: ProductFormData = {
  nombre: '',
  category_id: null,
  descripcion: '',
  peso_g: null,
  precio: 0,
  descuento_pct: null,
  descuento_desde: null,
  descuento_hasta: null,
  nuevo: true,
  destacado: false,
  activo: true,
  unidad: 'unidad',
  minimo: 1,
  salto: 1,
  precio_peinadora: null,
  precio_mayorista: null,
  hasColors: true,
  stock: 0,
  dias_entrega: null,
  variants: [],
}

export function ProductForm({ initial, categories, familias }: { initial: ProductFormData; categories: { id: string; nombre: string }[]; familias: string[] }) {
  const router = useRouter()
  const [d, setD] = useState<ProductFormData>(initial)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const set = (patch: Partial<ProductFormData>) => {
    setSaved(false)
    setD((x) => ({ ...x, ...patch }))
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    const r = await saveProduct(d)
    setSaving(false)
    if (!r.ok) {
      setErrors(r.errors)
      return
    }
    setErrors({})
    setSaved(true)
    // lo guardado pasa a ser el nuevo punto de partida del stock
    setD((x) => ({ ...x, stock_original: x.stock, variants: x.variants.map((v) => ({ ...v, stock_original: v.stock })) }))
    if (!d.id) router.push(`/admin/productos/${r.id}`)
    else router.refresh()
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <Card title="Información">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nombre" error={errors.nombre}>
            <Input value={d.nombre} onChange={(e) => set({ nombre: e.target.value })} />
          </Field>
          <Field label="Categoría">
            <Select value={d.category_id ?? ''} onChange={(e) => set({ category_id: e.target.value || null })}>
              <option value="">Sin categoría</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={d.unidad === 'gramo' ? 'Precio por gramo (COP)' : 'Precio (COP)'} error={errors.precio} hint={d.unidad === 'gramo' ? `100 g = ${formatCOP(d.precio * 100)}` : undefined}>
            <Input type="number" min={0} value={d.precio} onChange={(e) => set({ precio: Number(e.target.value || 0) })} />
          </Field>
          <Field label={d.unidad === 'gramo' ? 'Precio peinadora por gramo' : 'Precio peinadora'} error={errors.precio_peinadora} hint="Solo en el POS. Vacío = precio público">
            <Input type="number" min={0} value={d.precio_peinadora ?? ''} onChange={(e) => set({ precio_peinadora: numOrNull(e.target.value) })} />
          </Field>
          <Field label={d.unidad === 'gramo' ? 'Precio mayorista por gramo' : 'Precio mayorista'} error={errors.precio_mayorista} hint="Solo en el POS. Vacío = precio público">
            <Input type="number" min={0} value={d.precio_mayorista ?? ''} onChange={(e) => set({ precio_mayorista: numOrNull(e.target.value) })} />
          </Field>
          <Field label="Peso (gramos)" error={errors.peso_g}>
            <Input type="number" min={1} value={d.peso_g ?? ''} onChange={(e) => set({ peso_g: numOrNull(e.target.value) })} />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Descripción">
              <Textarea value={d.descripcion} onChange={(e) => set({ descripcion: e.target.value })} />
            </Field>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-5 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={d.activo} onChange={(e) => set({ activo: e.target.checked })} /> Visible en la tienda
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={d.nuevo} onChange={(e) => set({ nuevo: e.target.checked })} /> Nuevo
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={d.destacado} onChange={(e) => set({ destacado: e.target.checked })} /> Destacado (“Lo que está pegando”)
          </label>
        </div>
      </Card>

      <Card
        title="Venta por peso"
        actions={
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={d.unidad === 'gramo'}
              onChange={(e) => set(e.target.checked ? { unidad: 'gramo', minimo: 100, salto: 50 } : { unidad: 'unidad', minimo: 1, salto: 1 })}
            />
            Se vende por peso (gramos)
          </label>
        }
      >
        {d.unidad === 'gramo' ? (
          <div className="grid max-w-md gap-4 sm:grid-cols-2">
            <Field label="Mínimo (g)" error={errors.minimo}>
              <Input type="number" min={1} value={d.minimo ?? 100} onChange={(e) => set({ minimo: Number(e.target.value || 0) })} />
            </Field>
            <Field label="Salto (g)" error={errors.salto}>
              <Input type="number" min={1} value={d.salto ?? 50} onChange={(e) => set({ salto: Number(e.target.value || 0) })} />
            </Field>
            <p className="text-xs text-neutral-500 sm:col-span-2">El precio de arriba es por gramo y el stock se lleva en gramos.</p>
          </div>
        ) : (
          <p className="text-sm text-neutral-500">Se vende por unidades.</p>
        )}
      </Card>

      <Card title="Descuento">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Descuento (%)" error={errors.descuento_pct}>
            <Input type="number" min={0} max={90} value={d.descuento_pct ?? ''} onChange={(e) => set({ descuento_pct: numOrNull(e.target.value) })} />
          </Field>
          <Field label="Desde (opcional)">
            <Input type="date" value={d.descuento_desde ?? ''} onChange={(e) => set({ descuento_desde: e.target.value || null })} />
          </Field>
          <Field label="Hasta (opcional)">
            <Input type="date" value={d.descuento_hasta ?? ''} onChange={(e) => set({ descuento_hasta: e.target.value || null })} />
          </Field>
        </div>
      </Card>

      <Card
        title="Colores y stock"
        actions={
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={d.hasColors} onChange={(e) => set({ hasColors: e.target.checked })} /> Tiene varios colores
          </label>
        }
      >
        {d.hasColors ? (
          <>
            <VariantEditor value={d.variants} onChange={(variants) => set({ variants })} familias={familias} />
            {errors.variants && <p className="mt-2 text-sm font-medium text-red-600">{errors.variants}</p>}
          </>
        ) : (
          <div className="grid max-w-md gap-4 sm:grid-cols-2">
            <Field label={d.unidad === 'gramo' ? 'Stock (gramos)' : 'Stock'} error={errors.stock}>
              <Input type="number" min={0} value={d.stock} onChange={(e) => set({ stock: Number(e.target.value || 0) })} />
            </Field>
            <Field label="Días si no hay stock" hint="Vacío = Agotado">
              <Input type="number" min={1} value={d.dias_entrega ?? ''} onChange={(e) => set({ dias_entrega: numOrNull(e.target.value) })} />
            </Field>
          </div>
        )}
      </Card>

      <div className="sticky bottom-0 flex items-center gap-3 border-t border-black/10 bg-neutral-50/95 py-3">
        <Button disabled={saving}>{saving ? 'Guardando…' : 'Guardar producto'}</Button>
        {saved && <span className="text-sm font-medium text-green-700">✓ Guardado</span>}
        {errors.form && <span className="text-sm font-medium text-red-600">{errors.form}</span>}
      </div>
    </form>
  )
}
