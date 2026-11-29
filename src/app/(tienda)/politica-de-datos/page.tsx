import type { Metadata } from 'next'
import { getStoreSettings } from '@/lib/catalog/settings'

export const metadata: Metadata = { title: 'Política de tratamiento de datos' }

export default async function PoliticaPage() {
  const s = await getStoreSettings()
  const custom = s.politica_datos.trim()
  return (
    <article className="mx-auto max-w-2xl space-y-4 px-4 py-6 text-[15px] leading-relaxed">
      <h1 className="font-display text-3xl font-extrabold tracking-tighter">Política de tratamiento de datos personales</h1>
      {custom ? (
        custom.split(/\n{2,}/).map((p, i) => (
          <p key={i} className="whitespace-pre-line">
            {p}
          </p>
        ))
      ) : (
        <>
          <p className="rounded-pop border-2 border-fucsia bg-rosa p-3 text-sm font-bold">
            BORRADOR — reemplazar por la política de la empresa (Admin → Ajustes).
          </p>
          <p>
            {s.razon_social || 'La empresa'}
            {s.nit ? `, NIT ${s.nit},` : ''} es responsable del tratamiento de los datos personales que nos entregas al hacer un pedido
            (nombre, celular y dirección), conforme a la Ley 1581 de 2012 y sus decretos reglamentarios.
          </p>
          <p>
            Usamos tus datos únicamente para gestionar y entregar tu pedido y comunicarnos contigo por WhatsApp sobre él. No los
            vendemos ni los compartimos con terceros, salvo con la transportadora cuando el envío lo requiera.
          </p>
          <p>
            Como titular puedes conocer, actualizar, rectificar y solicitar la supresión de tus datos, o revocar esta autorización,
            escribiéndonos por WhatsApp{s.whatsapp ? ` al ${s.whatsapp}` : ''}
            {s.direccion ? ` o en ${s.direccion}` : ''}.
          </p>
        </>
      )}
    </article>
  )
}
