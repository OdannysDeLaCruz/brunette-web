'use client'

import { useEffect, useRef, useState } from 'react'
import type { PosProduct, PosVariant } from '@/lib/pos/search'
import { buildSalePayload, saleErrorMessage, saleTotal, validateSaleLocally, type SalePayload } from '@/lib/pos/sale'
import { usePosSale } from '@/lib/pos/store'
import { CustomerTypeSwitch } from './CustomerTypeSwitch'
import { PaymentBar } from './PaymentBar'
import { ProductPicker } from './ProductPicker'
import { SaleLines } from './SaleLines'
import { SaleReceipt, type SaleResult } from './SaleReceipt'
import { TodaySales, type TodaySale } from './TodaySales'

export type SaleFailure = { ok: false; error: string; variant_id?: string; stock?: number; tope?: number }

export type PosRegisterProps = {
  rol: 'admin' | 'vendedor'
  cap: number
  tienda?: string
  quick: PosProduct[]
  today: TodaySale[]
  search: (q: string) => Promise<PosProduct[]>
  createSale: (p: SalePayload) => Promise<SaleResult | SaleFailure>
  voidSale: (id: string, motivo: string) => Promise<{ ok: boolean; error?: string }>
  quickAdjust: (variantId: string, cantidad: number, motivo: string) => Promise<{ ok: boolean; error?: string }>
  onChange?: () => void
}

/** Pantalla de venta del POS: elegir productos, tipo de cliente, precio, medio de pago y cobrar. */
export function PosRegister({ rol, cap, tienda = 'Tienda', quick, today, search, createSale, voidSale, quickAdjust, onChange }: PosRegisterProps) {
  const s = usePosSale()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [receipt, setReceipt] = useState<{ sale: SaleResult; vuelta: number | null } | null>(null)
  const [voided, setVoided] = useState<Set<string>>(new Set())
  const key = useRef<string | null>(null)

  // la llave solo se reusa para reintentar la MISMA venta; si cambia algo, es otra venta
  useEffect(() => {
    key.current = null
  }, [s.lines, s.tipo, s.medio])

  const total = saleTotal(s.lines)
  const problems = validateSaleLocally(s.lines, rol, cap)

  function onPick(p: PosProduct, v: PosVariant) {
    setError(null)
    s.add({
      variantId: v.variantId,
      name: p.nombre,
      color: v.color,
      unit: p.unidad,
      min: p.minimo,
      step: p.salto,
      maxQty: v.stock,
      prices: v.prices,
      ...(v.cost !== undefined && { cost: v.cost }),
    })
  }

  async function charge() {
    if (problems.length) return setError(problems[0])
    setBusy(true)
    setError(null)
    key.current ??= crypto.randomUUID()
    try {
      const r = await createSale(buildSalePayload(s.lines, s.tipo, s.medio, key.current))
      key.current = null // respuesta definitiva: la próxima venta usa otra llave
      if (!r.ok) return setError(saleErrorMessage(r, s.lines))
      setReceipt({ sale: r, vuelta: s.medio === 'efectivo' && s.recibido != null ? s.recibido - r.total : null })
      s.clear()
      onChange?.()
    } catch {
      setError('Sin conexión. Revisa el internet y vuelve a tocar Cobrar (no se cobra dos veces).')
    } finally {
      setBusy(false)
    }
  }

  if (receipt) return <SaleReceipt sale={receipt.sale} tienda={tienda} vuelta={receipt.vuelta} onNew={() => setReceipt(null)} />

  return (
    <div className="space-y-5 pb-4">
      <ProductPicker rol={rol} quick={quick} search={search} onPick={onPick} quickAdjust={quickAdjust} />
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-black">Venta actual</h2>
          {s.lines.length > 0 && (
            <button type="button" onClick={() => s.clear()} className="text-sm text-gris">
              Vaciar
            </button>
          )}
        </div>
        <CustomerTypeSwitch value={s.tipo} onChange={s.setTipo} />
        <SaleLines lines={s.lines} rol={rol} cap={cap} setQty={s.setQty} setPrice={s.setPrice} remove={s.remove} />
      </section>
      {error && <p className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-rojo">{error}</p>}
      <div className="sticky bottom-2 z-20">
        <PaymentBar
          total={total}
          medio={s.medio}
          recibido={s.recibido}
          setMedio={s.setMedio}
          setRecibido={s.setRecibido}
          disabled={!s.lines.length || problems.length > 0}
          busy={busy}
          onCharge={charge}
        />
      </div>
      <TodaySales
        sales={today.filter((t) => !voided.has(t.id))}
        rol={rol}
        onVoid={async (id, motivo) => {
          const r = await voidSale(id, motivo)
          if (!r.ok) return setError(r.error ?? 'No se pudo anular.')
          setVoided((v) => new Set(v).add(id))
          onChange?.()
        }}
      />
    </div>
  )
}
