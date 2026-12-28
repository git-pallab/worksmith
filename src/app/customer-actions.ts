'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { getMe } from '@/lib/auth'
import { isDemo } from '@/lib/demo'
import { normalizePhone } from '@/lib/lead-schema'
import { explain, type Result } from '@/lib/result'
import { adminClient, userClient } from '@/lib/supabase/server'

const emailField = z.string().trim().toLowerCase().max(254).pipe(z.email())

export async function requestCode(raw: string): Promise<{ error?: string; demoCode?: string }> {
  const email = emailField.safeParse(raw)
  if (!email.success) return { error: 'Enter a valid email address.' }
  if (!isDemo()) {
    const { error } = await (await userClient()).auth.signInWithOtp({ email: email.data })
    if (!error) return {}
    console.error('Login code not sent:', error.code, error.message)
    return { error: error.status === 429 ? 'Please wait a minute before asking for another code.' : 'We could not send the code. Please try again.' }
  }
  // Demo only: show the code instead of emailing it, and never for staff accounts.
  const admin = adminClient()
  const { data, error } = await admin.auth.admin.generateLink({ type: 'magiclink', email: email.data })
  if (error) { console.error('Demo code failed:', error.message); return { error: 'We could not create a code. Please try again.' } }
  const { data: profile } = await admin.from('profiles').select('role').eq('id', data.user.id).single()
  if (profile?.role !== 'member') return { error: 'This is a staff account. Please use the staff sign-in page.' }
  return { demoCode: data.properties.email_otp }
}

export async function verifyCode(rawEmail: string, code: string): Promise<{ error?: string }> {
  const email = emailField.safeParse(rawEmail)
  if (!email.success || !/^\d{6,10}$/.test(code.trim())) return { error: 'Enter the code exactly as shown.' }
  const { error } = await (await userClient()).auth.verifyOtp({ email: email.data, token: code.trim(), type: 'email' })
  return error ? { error: 'That code is wrong or has expired. Please ask for a new one.' } : {}
}

export async function signOut() {
  await (await userClient()).auth.signOut({ scope: 'local' })
  redirect('/')
}

const uuid = z.uuid()
const holdSchema = z.object({
  type: z.string().max(40), start: z.iso.date(), end: z.iso.date().optional(),
  from: z.string().optional(), to: z.string().optional(), quantity: z.number().int().min(1).max(50),
  space: uuid.optional(), name: z.string().trim().min(1, 'Enter your name.').max(120),
  phone: z.string().trim().min(1, 'Enter your phone number.'), notes: z.string().trim().max(1000).optional(),
})
export type HoldInput = z.input<typeof holdSchema>

export async function holdBooking(input: HoldInput): Promise<{ id?: string; error?: string }> {
  const v = holdSchema.safeParse(input)
  if (!v.success) return { error: v.error.issues[0].message }
  const phone = normalizePhone(v.data.phone)
  if (!phone) return { error: 'Enter a valid phone number.' }
  if (!(await getMe())) return { error: 'Please sign in first.' }
  const { type, start, end, from, to, quantity, space, name, notes } = v.data
  const { data, error } = await (await userClient()).rpc('hold_booking', {
    p_space_type: type, p_start: start, p_name: name, p_phone: phone, p_end: end ?? null, p_from: from ?? null, p_to: to ?? null,
    p_quantity: quantity, p_space: space ?? null, p_notes: notes || null,
  })
  return error ? { error: explain(error) } : { id: data }
}

export async function payDemo(_: Result, form: FormData): Promise<Result> {
  if (!isDemo()) return { error: 'Online payment is not available yet.' }
  const id = uuid.safeParse(form.get('id'))
  if (!id.success) return { error: 'Booking not found.' }
  // Read as the customer, so nobody can pay for or confirm someone else's booking.
  const { data: b } = await (await userClient()).from('bookings').select('id, amount_paise').eq('id', id.data).eq('user_id', (await getMe())?.id ?? '').maybeSingle()
  if (!b) return { error: 'Booking not found.' }
  const { error } = await adminClient().rpc('confirm_payment', { p_booking: b.id, p_method: 'demo', p_reference: `demo-${b.id}`, p_amount_paise: b.amount_paise })
  if (error) return { error: explain(error) }
  revalidatePath('/account', 'layout')
  redirect(`/account/bookings/${b.id}/?new=1`)
}

async function call(fn: string, args: object, ok: string): Promise<Result> {
  const { error } = await (await userClient()).rpc(fn, args)
  if (error) return { error: explain(error) }
  revalidatePath('/account', 'layout')
  return { ok }
}

export async function releaseHold(_: Result, form: FormData): Promise<Result> {
  const r = await call('release_hold', { p_booking: form.get('id') }, 'Released.')
  if (r?.error) return r
  redirect('/booking-space/')
}
export async function requestCancellation(_: Result, form: FormData): Promise<Result> {
  const reason = String(form.get('reason') ?? '').trim()
  if (!reason) return { error: 'Please tell us why.' }
  return call('request_cancellation', { p_booking: form.get('id'), p_reason: reason.slice(0, 1000) }, 'Request sent. Our team will reply here.')
}
export async function answerQuote(_: Result, form: FormData): Promise<Result> {
  const accept = form.get('answer') === 'accept'
  return call('answer_quote', { p_quote: form.get('id'), p_accept: accept }, accept ? 'Thank you! Our team will contact you to finish the paperwork.' : 'Quote declined.')
}
export async function saveProfile(_: Result, form: FormData): Promise<Result> {
  const name = String(form.get('name') ?? '').trim(), phone = normalizePhone(String(form.get('phone') ?? ''))
  if (!name || name.length > 120) return { error: 'Enter your name.' }
  if (!phone) return { error: 'Enter a valid phone number.' }
  const me = await getMe()
  if (!me) return { error: 'Please sign in first.' }
  const { error } = await (await userClient()).from('profiles').update({ full_name: name, phone }).eq('id', me.id)
  if (error) return { error: explain(error) }
  revalidatePath('/account', 'layout')
  return { ok: 'Saved.' }
}
