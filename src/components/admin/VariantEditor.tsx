'use client'

import type { VariantFormData } from '@/lib/admin/products'
import { Button, inputCls, numOrNull } from './ui'

const empty: VariantFormData = { nombre_color: '', codigo_color: '', muestra_hex: '#1b1512', familia_color: null, precio: null, stock: 0, dias_entrega: null, activa: true }

export function VariantEditor({ value, onChange, familias }: { value: VariantFormData[]; onChange: (v: VariantFormData[]) => void; familias: string[] }) {
  const set = (i: number, patch: Partial<VariantFormData>) => onChange(value.map((v, k) => (k === i ? { ...v, ...patch } : v)))
  const move = (i: number, d: -1 | 1) => {
    const j = i + d
    if (j < 0 || j >= value.length) return
    const next = [...value]
    ;[next[i], next[j]] = [next[j], next[i]]
    onChange(next)
  }

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] text-sm">
          <thead className="text-left text-xs text-neutral-500">
            <tr>
              <th className="pb-2">Muestra</th>
              <th className="pb-2">Código</th>
              <th className="pb-2">Nombre del color</th>
              <th className="pb-2">Familia</th>
              <th className="pb-2">Precio propio</th>
              <th className="pb-2">Stock (unid. o g)</th>
              <th className="pb-2">Días si no hay</th>
              <th className="pb-2">Activo</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {value.map((v, i) => (
              <tr key={v.id ?? `new-${i}`} className="align-top">
                <td className="py-1 pr-2">
                  <input type="color" aria-label="Muestra" value={v.muestra_hex || '#000000'} onChange={(e) => set(i, { muestra_hex: e.target.value })} className="h-10 w-12 cursor-pointer rounded border border-black/15" />
                </td>
                <td className="py-1 pr-2">
                  <input aria-label="Código" className={`${inputCls} w-20`} value={v.codigo_color ?? ''} onChange={(e) => set(i, { codigo_color: e.target.value })} placeholder="1B" />
                </td>
                <td className="py-1 pr-2">
                  <input aria-label="Nombre del color" className={inputCls} value={v.nombre_color ?? ''} onChange={(e) => set(i, { nombre_color: e.target.value })} placeholder="Negro natural" />
                </td>
                <td className="py-1 pr-2">
                  <select aria-label="Familia" className={`${inputCls} w-32`} value={v.familia_color ?? ''} onChange={(e) => set(i, { familia_color: e.target.value || null })}>
                    <option value="">—</option>
                    {familias.map((f) => (
                      <option key={f}>{f}</option>
                    ))}
                  </select>
                </td>
                <td className="py-1 pr-2">
                  <input aria-label="Precio propio" type="number" min={0} className={`${inputCls} w-28`} value={v.precio ?? ''} onChange={(e) => set(i, { precio: numOrNull(e.target.value) })} placeholder="igual" />
                </td>
                <td className="py-1 pr-2">
                  <input aria-label="Stock" type="number" min={0} className={`${inputCls} w-20`} value={v.stock} onChange={(e) => set(i, { stock: Number(e.target.value || 0) })} />
                </td>
                <td className="py-1 pr-2">
                  <input aria-label="Días de entrega" type="number" min={1} className={`${inputCls} w-20`} value={v.dias_entrega ?? ''} onChange={(e) => set(i, { dias_entrega: numOrNull(e.target.value) })} placeholder="—" />
                </td>
                <td className="py-1 pr-2 pt-3">
                  <input type="checkbox" aria-label="Activo" checked={v.activa} onChange={(e) => set(i, { activa: e.target.checked })} />
                </td>
                <td className="whitespace-nowrap py-1 pt-2">
                  <button type="button" aria-label="Subir" onClick={() => move(i, -1)} className="px-1 text-neutral-500">↑</button>
                  <button type="button" aria-label="Bajar" onClick={() => move(i, 1)} className="px-1 text-neutral-500">↓</button>
                  <button type="button" onClick={() => onChange(value.filter((_, k) => k !== i))} className="px-1 text-red-600">Quitar</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Button type="button" variant="secondary" onClick={() => onChange([...value, { ...empty }])}>
        + Agregar color
      </Button>
      <p className="text-xs text-neutral-500">El costo de compra se carga en Inventario. “Días si no hay”: si el stock llega a 0, el color se puede pedir bajo pedido y llega en esos días. Déjalo vacío para mostrarlo como Agotado.</p>
    </div>
  )
}
