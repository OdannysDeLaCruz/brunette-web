'use client'

import { CUSTOMER_TYPES, type CustomerType } from '@/lib/domain/customer-price'

export function CustomerTypeSwitch({ value, onChange }: { value: CustomerType; onChange: (t: CustomerType) => void }) {
  return (
    <div role="radiogroup" aria-label="Tipo de cliente" className="grid grid-cols-3 gap-1 rounded-2xl bg-suave p-1">
      {CUSTOMER_TYPES.map((t) => (
        <button
          key={t.value}
          type="button"
          role="radio"
          aria-checked={value === t.value}
          onClick={() => onChange(t.value)}
          className={`h-10 rounded-xl text-sm font-bold transition ${value === t.value ? 'bg-tinta text-white' : 'text-tinta/70'}`}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}
