import { WhatsAppIcon } from '@/components/ui/icons'
import { whatsappUrl } from '@/lib/orders/message'

export function WholesaleCta({ phone, message }: { phone: string; message: string }) {
  if (!phone) return null
  return (
    <a
      href={whatsappUrl(phone, message)}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center justify-between gap-3 rounded-pop-lg border-2 border-tinta bg-lila p-4 shadow-pop"
    >
      <div>
        <p className="font-display text-lg font-extrabold leading-tight tracking-tight">¿Eres peinadora o quieres vender por mayor?</p>
        <p className="mt-1 text-sm text-tinta/75">Escríbenos y te contamos los precios especiales.</p>
      </div>
      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-tinta text-amarillo">
        <WhatsAppIcon />
      </span>
    </a>
  )
}
