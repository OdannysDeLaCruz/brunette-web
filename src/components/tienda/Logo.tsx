/** Logotipo provisional de texto: la última palabra va en sticker fucsia. Reemplazar por el logo real. */
export function Logo({ name }: { name: string }) {
  const words = name.trim().split(/\s+/)
  const last = words.pop() ?? ''
  return (
    <span className="font-display text-2xl font-extrabold lowercase tracking-tighter">
      {words.join('')}
      <span className="ml-0.5 inline-block -rotate-3 rounded-lg bg-fucsia px-1.5 text-white">{last}</span>
    </span>
  )
}
