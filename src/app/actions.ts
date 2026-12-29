'use server'

import { createHmac } from 'node:crypto'
import { headers } from 'next/headers'
import { createClient } from '@supabase/supabase-js'
import { leadSchema, type LeadState } from '@/lib/lead-schema'
import { getContact } from '@/lib/content'

const failed = async (): Promise<LeadState> => ({ status: 'error', message: `Sorry, we could not send your request. Please try again, or call us on ${(await getContact()).phone}.` })

export async function submitLead(_prev: LeadState, form: FormData): Promise<LeadState> {
  // Hidden field that people never see. A visible error, so a real person is never silently dropped.
  if (form.get('leave_blank')) return failed()

  const parsed = leadSchema.safeParse(Object.fromEntries(form))
  if (!parsed.success) {
    const fields: Record<string, string> = {}
    for (const issue of parsed.error.issues) fields[String(issue.path[0])] ??= issue.message
    return { status: 'error', message: 'Please check the highlighted fields.', fields }
  }

  const { SUPABASE_URL, SUPABASE_SECRET_KEY, IP_HASH_SECRET } = process.env
  if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) {
    console.error('Lead not saved: SUPABASE_URL or SUPABASE_SECRET_KEY is missing.')
    return failed()
  }

  const ip = (await headers()).get('x-forwarded-for')?.split(',')[0].trim()
  const ip_hash = ip && IP_HASH_SECRET ? createHmac('sha256', IP_HASH_SECRET).update(ip).digest('hex') : null

  const supabase = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, { auth: { persistSession: false } })
  const { error } = await supabase
    .rpc('submit_lead', { p: { ...parsed.data, ip_hash } })
    .abortSignal(AbortSignal.timeout(8000))

  if (error) {
    if (error.message.includes('too_many_requests'))
      return { status: 'error', message: `We already have several requests from you. Please call us on ${(await getContact()).phone}.` }
    console.error('Lead not saved:', error.code, error.message)
    return failed()
  }
  return { status: 'ok' }
}
