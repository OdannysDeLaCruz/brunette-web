'use client'

import { useState } from 'react'
import { deleteBanner, reorderBanners, saveBanner, type BannerInput } from '@/app/admin/(protegido)/banners/actions'
import { uploadToCatalog } from '@/lib/admin/images'
import { Button, Card, Field, Input } from './ui'

type B = BannerInput & { id: string }
const blank: BannerInput = { titulo: '', subtitulo: '', sticker: null, enlace: null, imagen_url: null, activo: true, desde: null, hasta: null }

function BannerEditor({ initial, onSaved, onDelete, onMove }: { initial: BannerInput; onSaved: (b: B) => void; onDelete?: () => void; onMove?: (d: -1 | 1) => void }) {
  const [b, setB] = useState(initial)
  const [msg, setMsg] = useState<string | null>(null)
  const set = (p: Partial<BannerInput>) => {
    setMsg(null)
    setB((x) => ({ ...x, ...p }))
  }
  return (
    <div className="grid gap-4 border-b border-black/5 py-4 last:border-0 sm:grid-cols-[160px_1fr]">
      <label className="relative grid aspect-[16/9] cursor-pointer place-items-center overflow-hidden rounded-lg border border-black/10 bg-neutral-100 text-xs text-neutral-500 sm:aspect-auto">
        {b.imagen_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={b.imagen_url} alt="" className="size-full object-cover" />
        ) : (
          'Imagen (opcional)'
        )}
        <input type="file" accept="image/*" hidden onChange={async (e) => e.target.files?.[0] && set({ imagen_url: await uploadToCatalog('banners', e.target.files[0]) })} />
      </label>
      <div className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Título">
            <Input value={b.titulo} onChange={(e) => set({ titulo: e.target.value })} />
          </Field>
          <Field label="Subtítulo">
            <Input value={b.subtitulo} onChange={(e) => set({ subtitulo: e.target.value })} />
          </Field>
          <Field label="Sticker" hint="Ej: ★ HASTA -20%">
            <Input value={b.sticker ?? ''} onChange={(e) => set({ sticker: e.target.value })} />
          </Field>
          <Field label="Enlace" hint="Ej: /categoria/trenzas">
            <Input value={b.enlace ?? ''} onChange={(e) => set({ enlace: e.target.value })} />
          </Field>
          <Field label="Desde (opcional)">
            <Input type="date" value={b.desde ?? ''} onChange={(e) => set({ desde: e.target.value || null })} />
          </Field>
          <Field label="Hasta (opcional)">
            <Input type="date" value={b.hasta ?? ''} onChange={(e) => set({ hasta: e.target.value || null })} />
          </Field>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={b.activo} onChange={(e) => set({ activo: e.target.checked })} /> Visible
          </label>
          <Button
            type="button"
            onClick={async () => {
              const r = await saveBanner(b)
              if (!r.ok) return setMsg(r.error ?? 'Error')
              setMsg('✓ Guardado')
              onSaved({ ...b, id: r.id! })
              if (!initial.id) setB(blank)
            }}
          >
            {initial.id ? 'Guardar' : 'Crear banner'}
          </Button>
          {onMove && (
            <>
              <button type="button" onClick={() => onMove(-1)} className="text-neutral-500">↑ Subir</button>
              <button type="button" onClick={() => onMove(1)} className="text-neutral-500">↓ Bajar</button>
            </>
          )}
          {onDelete && (
            <Button type="button" variant="danger" onClick={() => window.confirm('¿Eliminar este banner?') && onDelete()}>
              Eliminar
            </Button>
          )}
          {msg && <span>{msg}</span>}
        </div>
      </div>
    </div>
  )
}

export function BannerManager({ initial }: { initial: B[] }) {
  const [list, setList] = useState(initial)
  const move = (i: number, d: -1 | 1) => {
    const j = i + d
    if (j < 0 || j >= list.length) return
    const next = [...list]
    ;[next[i], next[j]] = [next[j], next[i]]
    setList(next)
    void reorderBanners(next.map((b) => b.id))
  }
  return (
    <div className="space-y-4">
      <Card title="Nuevo banner">
        <BannerEditor initial={blank} onSaved={(b) => setList((x) => [...x, b])} />
      </Card>
      <Card title="Banners del home (en orden)">
        {list.length ? (
          list.map((b, i) => (
            <BannerEditor
              key={b.id}
              initial={b}
              onSaved={(nb) => setList((x) => x.map((y) => (y.id === nb.id ? nb : y)))}
              onMove={(d) => move(i, d)}
              onDelete={() => {
                setList((x) => x.filter((y) => y.id !== b.id))
                void deleteBanner(b.id)
              }}
            />
          ))
        ) : (
          <p className="text-sm text-neutral-500">Aún no hay banners.</p>
        )}
      </Card>
    </div>
  )
}
