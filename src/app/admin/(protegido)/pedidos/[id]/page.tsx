import Link from 'next/link'
import { notFound } from 'next/navigation'
import { OrderPanel } from '@/components/admin/OrderPanel'
import { Card } from '@/components/admin/ui'
import { requireAdmin } from '@/lib/admin/auth'
import { formatCOP } from '@/lib/domain/money'
import { formatQty, lineAmount, type Unit } from '@/lib/domain/units'
import { whatsappUrl } from '@/lib/orders/message'

const estados = { nuevo: 'Nuevo', confirmado: 'Confirmado', entregado: 'Entregado', cancelado: 'Cancelado' } as const
const entrega = { domicilio: 'Domicilio en Valledupar', recogida: 'Recoge en tienda', corregimiento: 'Envío a corregimiento (por cotizar)' } as const

export default async function PedidoAdmin({ params }: PageProps<'/admin/pedidos/[id]'>) {
  const { supabase } = await requireAdmin()
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  const { data: o } = await supabase.from('orders').select('*, order_items(*)').eq('id', id).maybeSingle()
  if (!o) notFound()
  const fmt = new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', dateStyle: 'full', timeStyle: 'short' })

  return (
    <div className="space-y-4">
      <Link href={`/admin/pedidos?estado=${o.estado}`} className="text-sm text-neutral-500">
        ← Pedidos
      </Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold">Pedido #{o.codigo}</h1>
        <span className="rounded-full bg-neutral-900 px-3 py-0.5 text-xs font-semibold text-white">{estados[o.estado]}</span>
        <span className="text-sm text-neutral-500">{fmt.format(new Date(o.created_at))}</span>
      </div>
      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          <Card title="Productos">
            <ul className="divide-y divide-black/5 text-sm">
              {o.order_items.map((i) => (
                <li key={i.id} className="flex justify-between gap-3 py-2">
                  <span>
                    {formatQty(i.cantidad, i.unidad as Unit)} × {i.nombre_snapshot}
                    {i.color_snapshot && <span className="text-neutral-500"> · {i.color_snapshot}</span>}
                    {i.bajo_pedido && <span className="ml-2 rounded bg-amber-100 px-1.5 text-xs font-semibold text-amber-800">Bajo pedido · {i.dias_entrega} días</span>}
                  </span>
                  <span className="font-semibold">{formatCOP(lineAmount(Number(i.precio_unitario), i.cantidad, i.unidad as Unit))}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 border-t border-black/10 pt-3 text-right">
              Subtotal <b>{formatCOP(o.subtotal)}</b>
              {o.valor_envio != null && (
                <>
                  {' '}
                  + envío <b>{formatCOP(o.valor_envio)}</b> = <b>{formatCOP(o.subtotal + o.valor_envio)}</b>
                </>
              )}
            </p>
          </Card>
          <Card title="Cliente y entrega">
            <dl className="grid grid-cols-[120px_1fr] gap-y-1.5 text-sm">
              <dt className="text-neutral-500">Nombre</dt>
              <dd>{o.nombre}</dd>
              <dt className="text-neutral-500">Celular</dt>
              <dd>{o.celular}</dd>
              <dt className="text-neutral-500">Entrega</dt>
              <dd>
                {entrega[o.tipo_entrega]}
                {o.envio_gratis && ' · ¡gratis!'}
              </dd>
              {o.municipio && (
                <>
                  <dt className="text-neutral-500">Municipio</dt>
                  <dd>{o.municipio}</dd>
                </>
              )}
              {o.direccion && (
                <>
                  <dt className="text-neutral-500">Dirección</dt>
                  <dd>
                    {o.direccion}
                    {o.barrio && `, Barrio ${o.barrio}`}
                  </dd>
                </>
              )}
              {o.notas && (
                <>
                  <dt className="text-neutral-500">Notas</dt>
                  <dd>{o.notas}</dd>
                </>
              )}
            </dl>
            <a href={whatsappUrl(o.celular, `Hola ${o.nombre.split(' ')[0]}, te escribimos por tu pedido #${o.codigo}.`)} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex h-10 items-center rounded-lg bg-green-600 px-4 text-sm font-semibold text-white">
              Abrir chat
            </a>
          </Card>
        </div>
        <Card title="Estado">
          {o.estado === 'entregado' && (
            <p className="mb-3 text-sm text-neutral-600">
              Entregado{o.medio_pago ? ` · pagó con ${o.medio_pago}` : ''}
              {o.cash_session_id ? ' · en la caja del día' : o.medio_pago === 'efectivo' ? ' · efectivo fuera de caja' : ''}
            </p>
          )}
          <OrderPanel id={o.id} estado={o.estado} valorEnvio={o.valor_envio} nota={o.nota_interna} />
        </Card>
      </div>
    </div>
  )
}
