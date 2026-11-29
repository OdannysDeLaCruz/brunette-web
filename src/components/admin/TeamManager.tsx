'use client'

import { useState, useTransition } from 'react'
import { changePassword, createStaff, toggleStaff } from '@/app/admin/(protegido)/equipo/actions'
import type { StaffRow } from '@/lib/admin/team'
import { Button, Card, Field, Input, Select } from './ui'

export function TeamManager({ staff, me }: { staff: StaffRow[]; me: string }) {
  const [pending, start] = useTransition()
  const [msg, setMsg] = useState<string | null>(null)
  const [form, setForm] = useState({ nombre: '', email: '', password: '', rol: 'vendedor' as 'admin' | 'vendedor' })

  function onCreate(e: React.FormEvent) {
    e.preventDefault()
    start(async () => {
      const r = await createStaff(form)
      if (r.ok) {
        setForm({ nombre: '', email: '', password: '', rol: 'vendedor' })
        setMsg('Usuario creado. Ya puede entrar con su correo y contraseña.')
      } else setMsg(r.error)
    })
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
      <Card title="Usuarios">
        <ul className="divide-y divide-black/5">
          {staff.map((s) => (
            <li key={s.userId} className="flex flex-wrap items-center gap-3 py-3">
              <div className="min-w-40 flex-1">
                <p className="font-medium">{s.nombre}</p>
                <p className="text-xs text-neutral-500">{s.email}</p>
              </div>
              <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs">{s.rol === 'admin' ? 'Administradora' : 'Vendedora'}</span>
              <span className={`text-xs font-medium ${s.activo ? 'text-green-700' : 'text-red-600'}`}>{s.activo ? 'Activa' : 'Desactivada'}</span>
              <Button
                variant="secondary"
                disabled={pending}
                onClick={() => {
                  const p = window.prompt(`Nueva contraseña para ${s.nombre} (mínimo 8 caracteres)`)
                  if (p) start(async () => setMsg((await changePassword(s.userId, p)).ok ? 'Contraseña cambiada.' : 'La contraseña debe tener al menos 8 caracteres.'))
                }}
              >
                Contraseña
              </Button>
              {s.userId !== me && (
                <Button variant={s.activo ? 'danger' : 'secondary'} disabled={pending} onClick={() => start(async () => void (await toggleStaff(s.userId, !s.activo)))}>
                  {s.activo ? 'Desactivar' : 'Activar'}
                </Button>
              )}
            </li>
          ))}
        </ul>
      </Card>
      <Card title="Nuevo usuario">
        <form onSubmit={onCreate} className="space-y-3">
          <Field label="Nombre">
            <Input required value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} />
          </Field>
          <Field label="Correo">
            <Input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </Field>
          <Field label="Contraseña inicial" hint="Mínimo 8 caracteres">
            <Input type="text" required minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </Field>
          <Field label="Rol">
            <Select value={form.rol} onChange={(e) => setForm({ ...form, rol: e.target.value as 'admin' | 'vendedor' })}>
              <option value="vendedor">Vendedora (solo POS y caja)</option>
              <option value="admin">Administradora (todo)</option>
            </Select>
          </Field>
          <Button disabled={pending} className="w-full">
            Crear
          </Button>
          {msg && <p className="text-sm text-neutral-600">{msg}</p>}
        </form>
      </Card>
    </div>
  )
}
