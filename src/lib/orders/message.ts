import { formatCOP } from '@/lib/domain/money'
import { formatQty } from '@/lib/domain/units'
import type { OrderForMessage } from './types'

const formatCel = (c: string) => (c.length === 10 ? `${c.slice(0, 3)} ${c.slice(3, 6)} ${c.slice(6)}` : c)

function deliveryLine(o: OrderForMessage): string {
  if (o.deliveryType === 'recogida') return 'Entrega: Recojo en tienda'
  if (o.deliveryType === 'corregimiento') return `Entrega: ENVÍO POR COTIZAR — Municipio/corregimiento: ${o.municipio ?? ''}`
  return `Entrega: Domicilio en Valledupar (${o.freeDelivery ? '¡gratis!' : 'valor por confirmar'})`
}

export function buildWhatsAppMessage(o: OrderForMessage): string {
  const items = o.items.map((i) => {
    const parts = [`• ${formatQty(i.qty, i.unit ?? 'unidad')} × ${i.name}`]
    if (i.colorName) parts.push(i.colorName)
    parts.push(formatCOP(i.lineTotal))
    const backorder = i.backorderDays ? ` (bajo pedido, llega en ${i.backorderDays} ${i.backorderDays === 1 ? 'día' : 'días'})` : ''
    return parts.join(' — ') + backorder
  })

  const lines = ['¡Hola! Quiero hacer este pedido 🛍️', `Pedido #${o.codigo}`, '', ...items, '', `Subtotal: ${formatCOP(o.subtotal)}`, deliveryLine(o)]

  if (o.deliveryType !== 'recogida' && o.direccion) {
    lines.push(`Dirección: ${o.direccion}${o.barrio ? `, Barrio ${o.barrio}` : ''}`)
  }
  lines.push(`Nombre: ${o.nombre} · Cel: ${formatCel(o.celular)}`)
  if (o.notas?.trim()) lines.push(`Notas: ${o.notas.trim()}`)
  return lines.join('\n')
}

export function whatsappUrl(storePhone: string, text: string): string {
  return `https://wa.me/57${storePhone}?text=${encodeURIComponent(text)}`
}
