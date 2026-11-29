import Link from 'next/link'
import { ClockIcon, PinIcon, WhatsAppIcon } from '@/components/ui/icons'
import type { StoreSettings } from '@/lib/catalog/settings'
import { whatsappUrl } from '@/lib/orders/message'
import { Logo } from './Logo'

export function Footer({ s }: { s: StoreSettings }) {
  const socials = [
    ['Instagram', s.instagram],
    ['Facebook', s.facebook],
    ['TikTok', s.tiktok],
  ].filter(([, url]) => url)
  return (
    <footer className="mt-16 bg-tinta text-crema">
      <div className="mx-auto grid max-w-5xl gap-8 px-4 py-10 sm:grid-cols-2">
        <div className="space-y-3">
          <Logo name={s.nombre_tienda} />
          {s.direccion && (
            <p className="flex gap-2 text-sm"><PinIcon className="shrink-0" /> {s.direccion}</p>
          )}
          {s.horario && (
            <p className="flex gap-2 text-sm"><ClockIcon className="shrink-0" /> {s.horario}</p>
          )}
          {s.maps_url && (
            <a href={s.maps_url} target="_blank" rel="noopener noreferrer" className="inline-block rounded-full bg-amarillo px-4 py-1.5 font-display text-sm font-extrabold text-tinta">
              Cómo llegar
            </a>
          )}
        </div>
        <div className="space-y-3 text-sm">
          {s.whatsapp && (
            <a href={whatsappUrl(s.whatsapp, '¡Hola!')} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 font-bold">
              <WhatsAppIcon /> Escríbenos por WhatsApp
            </a>
          )}
          {socials.length > 0 && (
            <p className="flex gap-4">
              {socials.map(([name, url]) => (
                <a key={name} href={url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">{name}</a>
              ))}
            </p>
          )}
          <p className="text-crema/70">Domicilio en Valledupar · Recoge en tienda · Envíos a corregimientos</p>
          <p className="text-xs text-crema/60">
            {[s.razon_social, s.nit && `NIT ${s.nit}`].filter(Boolean).join(' · ')}
            {' · '}
            <Link href="/politica-de-datos" className="underline underline-offset-2">Política de tratamiento de datos</Link>
          </p>
        </div>
      </div>
    </footer>
  )
}
