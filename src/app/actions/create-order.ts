'use server'

import { headers } from 'next/headers'
import { placeOrder } from '@/lib/orders/place-order'
import type { CreateOrderInput, CreateOrderResult } from '@/lib/orders/types'
import { orderLimiter } from '@/lib/rate-limit'
import { createAdminSupabase } from '@/lib/supabase/admin'

export async function createOrder(input: CreateOrderInput): Promise<CreateOrderResult> {
  const h = await headers()
  const ip = h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip') || 'unknown'
  return placeOrder(input, { supabase: createAdminSupabase(), now: new Date(), ip, limiter: orderLimiter })
}
