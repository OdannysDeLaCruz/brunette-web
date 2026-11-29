'use client'

import { useState } from 'react'
import { reorderCategories, saveCategory } from '@/app/admin/(protegido)/categorias/actions'
import { uploadToCatalog } from '@/lib/admin/images'
import { Button, Card, inputCls } from './ui'

type Cat = { id: string; nombre: string; slug: string; imagen_url: string | null; activa: boolean }

export function CategoryManager({ initial }: { initial: Cat[] }) {
  const [cats, setCats] = useState(initial)
  const [nuevo, setNuevo] = useState('')
  const [msg, setMsg] = useState<string | null>(null)

  async function save(c: Cat) {
    const r = await saveCategory({ id: c.id, nombre: c.nombre, imagen_url: c.imagen_url, activa: c.activa })
    setMsg(r.ok ? '✓ Guardado' : Object.values(r.errors)[0])
  }

  async function add() {
    const r = await saveCategory({ nombre: nuevo, imagen_url: null, activa: true })
    if (!r.ok) return setMsg(Object.values(r.errors)[0])
    setCats((x) => [...x, { id: r.id, nombre: nuevo, slug: '', imagen_url: null, activa: true }])
    setNuevo('')
    setMsg('✓ Categoría creada')
  }

  function move(i: number, d: -1 | 1) {
    const j = i + d
    if (j < 0 || j >= cats.length) return
    const next = [...cats]
    ;[next[i], next[j]] = [next[j], next[i]]
    setCats(next)
    void reorderCategories(next.map((c) => c.id))
  }

  const update = (id: string, patch: Partial<Cat>) => setCats((x) => x.map((c) => (c.id === id ? { ...c, ...patch } : c)))

  return (
    <div className="space-y-4">
      <Card title="Nueva categoría">
        <div className="flex gap-2">
          <input className={inputCls} value={nuevo} onChange={(e) => setNuevo(e.target.value)} placeholder="Ej: Pelucas" />
          <Button type="button" onClick={add}>
            Crear
          </Button>
        </div>
      </Card>
      {msg && <p className="text-sm font-medium">{msg}</p>}
      <Card title="Categorías (el orden es el de la tienda)">
        <ul className="divide-y divide-black/5">
          {cats.map((c, i) => (
            <li key={c.id} className="flex flex-wrap items-center gap-3 py-3">
              <div className="flex flex-col">
                <button type="button" aria-label="Subir" onClick={() => move(i, -1)} className="text-neutral-500">↑</button>
                <button type="button" aria-label="Bajar" onClick={() => move(i, 1)} className="text-neutral-500">↓</button>
              </div>
              <label className="relative grid size-14 cursor-pointer place-items-center overflow-hidden rounded-lg border border-black/10 bg-neutral-100 text-xs text-neutral-500">
                {c.imagen_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.imagen_url} alt="" className="size-full object-cover" />
                ) : (
                  'Foto'
                )}
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={async (e) => {
                    const f = e.target.files?.[0]
                    if (!f) return
                    const url = await uploadToCatalog('categorias', f)
                    update(c.id, { imagen_url: url })
                    await save({ ...c, imagen_url: url })
                  }}
                />
              </label>
              <input className={`${inputCls} max-w-xs`} value={c.nombre} onChange={(e) => update(c.id, { nombre: e.target.value })} />
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={c.activa} onChange={(e) => update(c.id, { activa: e.target.checked })} /> Visible
              </label>
              <Button type="button" variant="secondary" onClick={() => save(c)}>
                Guardar
              </Button>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  )
}
