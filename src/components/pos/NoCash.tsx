import Link from 'next/link'

export function NoCash() {
  return (
    <div className="rounded-2xl bg-suave p-6 text-center">
      <p className="text-lg font-bold">Abre la caja para vender</p>
      <p className="mt-1 text-sm text-gris">Cuenta la base en efectivo y empieza el día.</p>
      <Link href="/pos/caja" className="mt-4 inline-block rounded-xl bg-tinta px-5 py-3 font-semibold text-white">
        Abrir caja
      </Link>
    </div>
  )
}
