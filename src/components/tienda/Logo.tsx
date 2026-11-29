/** Logotipo provisional de texto (tema C): nombre en minúsculas + punto de color. Reemplazar por el logo real. */
export function Logo({ name }: { name: string }) {
  return (
    <span className="font-display text-xl font-bold lowercase tracking-tight">
      {name.trim().replace(/\s+/g, '')}
      <span className="ml-0.5 inline-block size-2.5 rounded-full bg-fucsia" aria-hidden />
    </span>
  )
}
