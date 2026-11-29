import { PopButton } from '@/components/ui/PopButton'
import { Sticker } from '@/components/ui/Sticker'

export default function Page() {
  return (
    <main className="mx-auto max-w-md space-y-4 p-6">
      <h1 className="font-display text-3xl font-extrabold tracking-tight">Pop Caribe</h1>
      <div className="flex gap-3"><Sticker>-15%</Sticker><Sticker tone="fucsia" rotate={6}>¡Nuevo!</Sticker></div>
      <input className="w-full rounded-pop border-2 border-tinta bg-white px-4 py-3 shadow-pop" placeholder="¿Qué te vas a hacer hoy?" />
      <PopButton variant="accent">Agregar +</PopButton>
    </main>
  )
}
