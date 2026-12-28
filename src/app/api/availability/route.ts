import { z } from 'zod'
import { explain } from '@/lib/result'
import { publicClient } from '@/lib/supabase/server'

const time = z.string().regex(/^\d\d:00$/).optional()
const query = z.object({ type: z.string().max(40), start: z.iso.date(), end: z.iso.date().optional(), from: time, to: time })

export async function GET(request: Request) {
  const q = query.safeParse(Object.fromEntries(new URL(request.url).searchParams))
  const headers = { 'cache-control': 'no-store' }
  if (!q.success) return Response.json({ error: 'Please check the date and time.' }, { status: 400, headers })
  const { data, error } = await publicClient().rpc('check_availability', {
    p_space_type: q.data.type, p_start: q.data.start, p_end: q.data.end ?? null, p_from: q.data.from ?? null, p_to: q.data.to ?? null,
  })
  return error ? Response.json({ error: explain(error) }, { status: 422, headers }) : Response.json({ spaces: data }, { headers })
}
