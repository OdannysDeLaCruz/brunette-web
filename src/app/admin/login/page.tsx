'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { createBrowserSupabase } from '@/lib/supabase/client'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    const supabase = createBrowserSupabase()
    const { error: e1 } = await supabase.auth.signInWithPassword({ email, password })
    if (e1) {
      setError('Correo o contraseña incorrectos.')
      setLoading(false)
      return
    }
    const { data: rol } = await supabase.rpc('staff_role')
    if (!rol) {
      await supabase.auth.signOut()
      setError('Esta cuenta no tiene acceso.')
      setLoading(false)
      return
    }
    router.replace(rol === 'admin' ? '/admin' : '/pos')
    router.refresh()
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-white px-4">
      <form onSubmit={onSubmit} className="w-full max-w-sm space-y-4 rounded-2xl border border-black/10 p-6 shadow-sm">
        <div>
          <h1 className="text-xl font-bold">Ingresar</h1>
          <p className="text-sm text-black/60">Ingresa con tu correo y contraseña.</p>
        </div>
        <label className="block text-sm font-medium">
          Correo
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" className="mt-1 h-11 w-full rounded-lg border border-black/15 px-3" />
        </label>
        <label className="block text-sm font-medium">
          Contraseña
          <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" className="mt-1 h-11 w-full rounded-lg border border-black/15 px-3" />
        </label>
        {error && <p className="text-sm font-medium text-red-600">{error}</p>}
        <button disabled={loading} className="h-11 w-full rounded-lg bg-tinta font-semibold text-white disabled:opacity-50">
          {loading ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
    </main>
  )
}
