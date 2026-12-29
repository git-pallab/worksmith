import { z } from 'zod'
import { explain } from '@/lib/result'
import { publicClient } from '@/lib/supabase/server'

const query = z.object({ type: z.string().max(40), day: z.iso.date() })

/** The rooms of one kind and their taken hours on one day. Never says who booked. */
export async function GET(request: Request) {
  const q = query.safeParse(Object.fromEntries(new URL(request.url).searchParams))
  const headers = { 'cache-control': 'no-store' }
  if (!q.success) return Response.json({ error: 'Please check the date.' }, { status: 400, headers })
  const { data, error } = await publicClient().rpc('day_slots', { p_space_type: q.data.type, p_day: q.data.day })
  return error ? Response.json({ error: explain(error) }, { status: 422, headers }) : Response.json({ rooms: data }, { headers })
}
