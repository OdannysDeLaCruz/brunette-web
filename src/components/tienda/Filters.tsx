'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'

const chip = (on: boolean) =>
  `shrink-0 rounded-full border border-black/[0.06] px-3 py-1.5 text-xs font-bold transition ${on ? 'border-fucsia bg-fucsia text-white' : 'bg-suave border-transparent'}`

export function Filters({ familias }: { familias: string[] }) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()

  const set = (key: string, value: string | null) => {
    const next = new URLSearchParams(params.toString())
    if (value == null) next.delete(key)
    else next.set(key, value)
    const qs = next.toString()
    router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
  }
  const toggle = (key: string, value: string) => set(key, params.get(key) === value ? null : value)

  return (
    <div className="space-y-2.5">
      <div className="no-scrollbar flex items-center gap-2 overflow-x-auto px-4">
        <button type="button" aria-pressed={params.get('hoy') === '1'} onClick={() => toggle('hoy', '1')} className={chip(params.get('hoy') === '1')}>
          Disponible hoy
        </button>
        <button type="button" aria-pressed={params.get('descuento') === '1'} onClick={() => toggle('descuento', '1')} className={chip(params.get('descuento') === '1')}>
          En descuento
        </button>
        <label className="ml-auto flex shrink-0 items-center gap-1 text-xs font-bold">
          <span className="sr-only">Ordenar</span>
          <select
            aria-label="Ordenar"
            value={params.get('orden') ?? 'relevancia'}
            onChange={(e) => set('orden', e.target.value === 'relevancia' ? null : e.target.value)}
            className="rounded-full border border-black/[0.06] bg-white px-2.5 py-1.5 font-bold"
          >
            <option value="relevancia">Relevancia</option>
            <option value="precio_asc">Menor precio</option>
            <option value="precio_desc">Mayor precio</option>
            <option value="nuevos">Nuevos</option>
          </select>
        </label>
      </div>
      {familias.length > 0 && (
        <div role="group" aria-label="Color" className="no-scrollbar flex gap-2 overflow-x-auto px-4">
          {familias.map((f) => (
            <button key={f} type="button" aria-pressed={params.get('familia') === f} onClick={() => toggle('familia', f)} className={chip(params.get('familia') === f)}>
              {f}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
