'use client'

import Form from 'next/form'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { SearchIcon } from '@/components/ui/icons'

type Suggestion = { slug: string; name: string; imageUrl: string | null }

export function SearchBox({ className = '' }: { className?: string }) {
  const [q, setQ] = useState('')
  const [items, setItems] = useState<Suggestion[]>([])
  const [open, setOpen] = useState(false)
  const boxRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const term = q.trim()
    if (term.length < 2) return
    const ctrl = new AbortController()
    const t = setTimeout(() => {
      fetch(`/api/sugerencias?q=${encodeURIComponent(term)}`, { signal: ctrl.signal })
        .then((r) => r.json())
        .then((d: { items: Suggestion[] }) => setItems(d.items))
        .catch(() => {})
    }, 200)
    return () => {
      clearTimeout(t)
      ctrl.abort()
    }
  }, [q])

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('click', onDoc)
    return () => document.removeEventListener('click', onDoc)
  }, [])

  const show = open && q.trim().length >= 2 && items.length > 0

  return (
    <div ref={boxRef} className={`relative ${className}`}>
      <Form action="/buscar" role="search" onSubmit={() => setOpen(false)}>
        <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-gris" />
        <input
          name="q"
          type="search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          placeholder="Buscar trenzas, colores, maquillaje…"
          aria-label="Buscar productos"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={show}
          aria-controls="sugerencias"
          autoComplete="off"
          enterKeyHint="search"
          className="h-12 w-full rounded-pop border border-transparent bg-suave pl-11 pr-4 text-[15px] outline-none placeholder:text-gris focus:border-fucsia/40 focus:bg-white"
        />
      </Form>
      {show && (
        <ul id="sugerencias" className="absolute inset-x-0 top-full z-40 mt-2 overflow-hidden rounded-pop border border-black/[0.06] bg-white shadow-pop">
          {items.map((s) => (
            <li key={s.slug}>
              <Link href={`/producto/${s.slug}`} onClick={() => setOpen(false)} className="block px-4 py-2.5 text-sm font-semibold hover:bg-rosa">
                {s.name}
              </Link>
            </li>
          ))}
          <li>
            <Link href={`/buscar?q=${encodeURIComponent(q.trim())}`} onClick={() => setOpen(false)} className="block bg-crema px-4 py-2.5 text-sm font-bold text-fucsia">
              Ver todos los resultados →
            </Link>
          </li>
        </ul>
      )}
    </div>
  )
}
