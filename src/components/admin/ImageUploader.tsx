'use client'

import { useState } from 'react'
import { addImage, deleteImage, reorderImages } from '@/app/admin/(protegido)/productos/actions'
import { uploadToCatalog } from '@/lib/admin/images'
import { Card } from './ui'

type Img = { id: string; url: string; variant_id: string | null; orden: number }

export function ImageUploader({ productId, variants, initial }: { productId: string; variants: { id: string; label: string }[]; initial: Img[] }) {
  const [images, setImages] = useState<Img[]>([...initial].sort((a, b) => a.orden - b.orden))
  const [target, setTarget] = useState<string>('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [dragId, setDragId] = useState<string | null>(null)

  async function onFiles(files: FileList | null) {
    if (!files?.length) return
    setBusy(true)
    setError(null)
    try {
      for (const file of Array.from(files)) {
        const url = await uploadToCatalog(`productos/${productId}`, file)
        const img = await addImage(productId, target || null, url)
        if (img) setImages((x) => [...x, img])
      }
    } catch {
      setError('No se pudo subir alguna foto. Intenta con JPG o PNG de menos de 15 MB.')
    } finally {
      setBusy(false)
    }
  }

  function drop(overId: string) {
    if (!dragId || dragId === overId) return
    const next = [...images]
    const from = next.findIndex((i) => i.id === dragId)
    const to = next.findIndex((i) => i.id === overId)
    next.splice(to, 0, next.splice(from, 1)[0])
    setImages(next)
    setDragId(null)
    void reorderImages(next.map((i) => i.id))
  }

  const labelOf = (id: string | null) => (id ? variants.find((v) => v.id === id)?.label ?? 'color' : 'General')

  return (
    <Card title="Fotos">
      <div className="mb-4 flex flex-wrap items-center gap-3 text-sm">
        <label className="flex items-center gap-2">
          Subir para:
          <select value={target} onChange={(e) => setTarget(e.target.value)} className="h-9 rounded-lg border border-black/15 px-2">
            <option value="">General (todos los colores)</option>
            {variants.map((v) => (
              <option key={v.id} value={v.id}>
                Color {v.label}
              </option>
            ))}
          </select>
        </label>
        <label className="inline-flex h-9 cursor-pointer items-center rounded-lg bg-neutral-900 px-4 font-semibold text-white">
          {busy ? 'Subiendo…' : '+ Subir fotos'}
          <input type="file" accept="image/*" multiple hidden disabled={busy} onChange={(e) => onFiles(e.target.files)} />
        </label>
        {error && <span className="text-red-600">{error}</span>}
      </div>
      {images.length ? (
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-6">
          {images.map((img) => (
            <li
              key={img.id}
              draggable
              onDragStart={() => setDragId(img.id)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => drop(img.id)}
              className="group relative aspect-square cursor-move overflow-hidden rounded-lg border border-black/10 bg-neutral-100"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.url} alt="" className="size-full object-cover" />
              <span className="absolute left-1 top-1 rounded bg-white/90 px-1.5 text-[10px] font-semibold">{labelOf(img.variant_id)}</span>
              <button
                type="button"
                onClick={() => {
                  setImages((x) => x.filter((i) => i.id !== img.id))
                  void deleteImage(img.id)
                }}
                className="absolute right-1 top-1 hidden rounded bg-white/90 px-1.5 text-xs text-red-600 group-hover:block"
              >
                Quitar
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-neutral-500">Sin fotos. La tienda muestra una ilustración mientras tanto.</p>
      )}
      <p className="mt-3 text-xs text-neutral-500">Arrastra las fotos para cambiar el orden. La primera es la portada.</p>
    </Card>
  )
}
