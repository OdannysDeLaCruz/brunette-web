import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { OpenWhatsApp } from '@/components/tienda/OpenWhatsApp'
import { WhatsAppIcon } from '@/components/ui/icons'
import { Sticker } from '@/components/ui/Sticker'
import { getStoreSettings } from '@/lib/catalog/settings'
import { totalLabel } from '@/lib/domain/delivery'
import { formatCOP } from '@/lib/domain/money'
import { formatQty } from '@/lib/domain/units'
import { whatsappUrl } from '@/lib/orders/message'
import { fetchPublicOrder } from '@/lib/orders/public'
import { createAdminSupabase } from '@/lib/supabase/admin'

export const metadata: Metadata = { title: 'Tu pedido', robots: { index: false } }

const entregas = {
  domicilio: 'Domicilio en Valledupar',
  recogida: 'Recoges en tienda',
  corregimiento: 'Envío a corregimiento (por cotizar)',
} as const

async function Pedido({ params }: { params: PageProps<'/pedido/[token]'>['params'] }) {
  const { token } = await params
  const [o, s] = await Promise.all([fetchPublicOrder(createAdminSupabase(), token), getStoreSettings()])
  if (!o) notFound()
  return (
    <div className="mx-auto max-w-xl space-y-5 px-4 pt-6">
      <OpenWhatsApp token={token} />
      <div className="relative overflow-hidden rounded-pop-lg border border-black/[0.06] bg-fucsia p-6 text-white shadow-pop">
        <Sticker tone="tinta">
          Pedido #{o.codigo}
        </Sticker>
        <h1 className="mt-3 font-display text-3xl font-bold leading-none tracking-tight">¡Tu pedido #{o.codigo} está listo!</h1>
        <p className="mt-2 text-sm">Te respondemos por WhatsApp para confirmar disponibilidad y entrega.</p>
      </div>
      {s.whatsapp && (
        <a
          href={whatsappUrl(s.whatsapp, `¡Hola! Te escribo por mi pedido #${o.codigo}`)}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 rounded-pop border border-black/[0.06] bg-amarillo p-3 font-display font-bold shadow-pop"
        >
          <WhatsAppIcon /> Si WhatsApp no se abrió, toca aquí
        </a>
      )}
      <div className="rounded-pop-lg border border-black/[0.06] bg-white p-4">
        <ul className="divide-y divide-tinta/10">
          {o.items.map((i, k) => (
            <li key={k} className="flex justify-between gap-3 py-2 text-sm">
              <span>
                {formatQty(i.qty, i.unit)} × {i.name}
                {i.colorName && <span className="text-gris"> · {i.colorName}</span>}
                {i.backorderDays && <span className="block text-xs font-bold text-[#b36b00]">Bajo pedido · llega en {i.backorderDays} días</span>}
              </span>
              <span className="font-bold">{formatCOP(i.lineTotal)}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 border-t border-black/[0.06] pt-3 text-sm">{entregas[o.deliveryType]}
          {o.freeDelivery && o.deliveryType === "domicilio" && " · ¡gratis!"}</p>
        <p className="font-display text-lg font-bold">{totalLabel(o.deliveryType, o.subtotal, o.freeDelivery)}</p>
      </div>
      <Link href="/" className="block text-center font-bold text-fucsia">
        Seguir comprando
      </Link>
    </div>
  )
}

export default function PedidoPage({ params }: PageProps<'/pedido/[token]'>) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse" />}>
      <Pedido params={params} />
    </Suspense>
  )
}
