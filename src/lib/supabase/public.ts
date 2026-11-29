import { createClient } from '@supabase/supabase-js'
import type { Database } from './types'

/** Cliente anónimo sin cookies: seguro dentro de 'use cache' para leer el catálogo público. */
export function createPublicSupabase() {
  return createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}
