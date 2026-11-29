import Form from 'next/form'
import { SearchIcon } from '@/components/ui/icons'

export function SearchBox({ className = '', defaultValue = '' }: { className?: string; defaultValue?: string }) {
  return (
    <Form action="/buscar" role="search" className={`relative ${className}`}>
      <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-gris" />
      <input
        name="q"
        type="search"
        defaultValue={defaultValue}
        placeholder="¿Qué te vas a hacer hoy?"
        aria-label="Buscar productos"
        autoComplete="off"
        className="h-12 w-full rounded-pop border-2 border-tinta bg-white pl-11 pr-4 text-[15px] shadow-pop outline-none placeholder:text-gris focus:border-fucsia"
      />
    </Form>
  )
}
