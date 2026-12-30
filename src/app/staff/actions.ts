'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { getMe, safeNext } from '@/lib/auth'
import { call, done, edited, paise, readBilling, text } from '@/lib/form'
import { gstinValid } from '@/lib/gst'
import { normalizePhone } from '@/lib/lead-schema'
import { explain, type Result } from '@/lib/result'
import { dayRange, leadStatuses } from '@/lib/staff'
import { adminClient, userClient } from '@/lib/supabase/server'

// The database checks the person's role on every one of these calls. Server-side checks
// are added only where the secret key is used.

export async function staffSignIn(_: Result, f: FormData): Promise<Result> {
  const db = await userClient()
  const { data, error } = await db.auth.signInWithPassword({ email: text(f, 'email', 254).toLowerCase(), password: String(f.get('password') ?? '') })
  if (error) return { error: error.status === 429 ? 'Too many attempts. Please wait a few minutes.' : 'Wrong email or password.' }
  const { data: p } = await db.from('profiles').select('role').eq('id', data.user.id).single()
  if (!p || p.role === 'member') { await db.auth.signOut({ scope: 'local' }); return { error: 'This is not a staff account.' } }
  const next = safeNext(f.get('next'), '/staff/')
  redirect(next.startsWith('/staff/') ? next : '/staff/')
}

export type StaffBooking = { type: string; start: string; end?: string; from?: string; to?: string; quantity: number; space?: string; name: string; email: string; phone: string; method: string; notes: string; billing: { billing_name: string; gstin: string; billing_address: string } }
export async function staffBook(b: StaffBooking): Promise<{ id?: string; error?: string }> {
  if (!b.name.trim()) return { error: 'Enter the customer name.' }
  if (b.email.trim() && !z.email().safeParse(b.email.trim()).success) return { error: 'Enter a valid email address.' }
  const phone = b.phone.trim() ? normalizePhone(b.phone) : ''
  if (phone === null) return { error: 'Enter a valid phone number.' }
  const billing = readBilling(new Map(Object.entries(b.billing)))
  if ('error' in billing) return billing
  if (b.method === 'membership' && !b.email.trim()) return { error: 'Enter the email of the team member, so their included hours can be found.' }
  const { data, error } = await (await userClient()).rpc('staff_book', {
    p_space_type: b.type, p_start: b.start, p_name: b.name, p_method: b.method, p_email: b.email || null, p_phone: phone || null, p_end: b.end ?? null,
    p_from: b.from ?? null, p_to: b.to ?? null, p_quantity: b.quantity, p_space: b.space ?? null, p_notes: b.notes || null,
    p_billing_name: billing.name || null, p_gstin: billing.gstin || null, p_billing_address: billing.address || null,
  })
  if (error) return { error: explain(error) }
  revalidatePath('/staff', 'layout')
  return { id: data }
}
export async function checkIn(_: Result, f: FormData) { return call('check_in', { p_booking: f.get('id') }, 'Checked in.') }
export async function recordPayment(_: Result, f: FormData) { return call('record_payment', { p_booking: f.get('id'), p_method: f.get('method'), p_reference: text(f, 'reference', 120) }, 'Payment recorded.') }
export async function moveBooking(_: Result, f: FormData) { return call('move_booking', { p_item: f.get('item'), p_space: f.get('space') }, 'Moved.') }
export async function staffCancel(_: Result, f: FormData): Promise<Result> {
  const refund = paise(text(f, 'refund') || '0'), reason = text(f, 'reason')
  if (refund === null) return { error: 'Enter a valid refund amount.' }
  if (!reason) return { error: 'Enter a reason.' }
  return call('staff_cancel', { p_booking: f.get('id'), p_reason: reason, p_refund_paise: refund }, 'Booking cancelled.')
}
export async function decideCancellation(_: Result, f: FormData): Promise<Result> {
  const approve = f.get('answer') === 'approve', refund = paise(text(f, 'refund') || '0')
  if (approve && refund === null) return { error: 'Enter a valid refund amount.' }
  return call('decide_cancellation', { p_request: f.get('id'), p_approve: approve, p_refund_paise: approve ? refund : 0, p_note: text(f, 'note') || null }, approve ? 'Approved.' : 'Declined.')
}

export async function updateLead(_: Result, f: FormData) {
  return edited((await userClient()).from('leads').update({ status: text(f, 'status'), staff_notes: text(f, 'notes', 4000) || null }).eq('id', f.get('id')).select('id'))
}
/** The same as Follow up on the lead's page, but it leaves the notes alone. */
export async function moveLead(id: string, status: string): Promise<Result> {
  if (!z.uuid().safeParse(id).success || !leadStatuses.includes(status)) return { error: 'Please reload the page and try again.' }
  return edited((await userClient()).from('leads').update({ status }).eq('id', id).select('id'))
}
export async function sendQuote(_: Result, f: FormData): Promise<Result> {
  const price = paise(text(f, 'price')), quantity = Number(f.get('quantity')), description = text(f, 'description', 2000)
  if (!description) return { error: 'Describe what the quote covers.' }
  if (!price) return { error: 'Enter a valid price.' }
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 1000) return { error: 'Enter a valid quantity.' }
  if (!z.iso.date().safeParse(f.get('valid_until')).success) return { error: 'Choose how long the quote is valid.' }
  return call('send_quote', { p_lead: f.get('id'), p_description: description, p_quantity: quantity, p_unit_price_paise: price, p_period: f.get('period'), p_valid_until: f.get('valid_until') }, 'Quote sent. The customer sees it after signing in with this email.')
}
export async function updateTour(_: Result, f: FormData): Promise<Result> {
  const status = text(f, 'status'), at = text(f, 'at')
  if (status === 'confirmed' && !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(at)) return { error: 'Choose a date and time.' }
  return call('update_tour', { p_tour: f.get('id'), p_status: status, p_at: status === 'confirmed' ? `${at}:00+05:30` : null }, 'Updated.')
}

export async function saveSpaceType(_: Result, f: FormData): Promise<Result> {
  const price = paise(text(f, 'price')), min = Number(f.get('min_units') ?? 1)
  if (price === null) return { error: 'Enter a valid price.' }
  if (!Number.isInteger(min) || min < 1 || min > 24) return { error: 'Minimum must be between 1 and 24.' }
  return edited((await userClient()).from('space_types').update({ price_paise: price, min_units: min, active: f.get('active') === 'on', included_hours: f.get('included_hours') === 'on' }).eq('slug', f.get('slug')).select('slug'), 'Saved.', true)
}
export async function savePlan(_: Result, f: FormData): Promise<Result> {
  const price = paise(text(f, 'price'))
  if (price === null) return { error: 'Enter a valid price.' }
  return edited((await userClient()).from('plans').update({ price_paise: price }).eq('slug', f.get('slug')).select('slug'), 'Saved.', true)
}
export async function saveSpace(_: Result, f: FormData): Promise<Result> {
  const db = await userClient(), name = text(f, 'name', 80), capacity = Number(f.get('capacity')), raw = text(f, 'price'), price = raw ? paise(raw) : null
  if (!name) return { error: 'Enter a name.' }
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 500) return { error: 'Capacity must be between 1 and 500.' }
  if (raw && price === null) return { error: 'Enter a valid price, or leave it empty.' }
  const id = f.get('id')
  const values = { name, capacity, price_paise: price }
  if (id) {
    const r = await db.from('spaces').update({ ...values, active: f.get('active') === 'on' }).eq('id', id).select('id')
    return r.error?.code === '23505' ? { error: 'Another space already has this name.' } : edited(Promise.resolve(r))
  }
  const { data: loc } = await db.from('locations').select('id').order('slug').limit(1).single()
  const r = await db.from('spaces').insert({ ...values, space_type: f.get('type'), location_id: loc?.id }).select('id')
  return r.error?.code === '23505' ? { error: 'Another space already has this name.' } : edited(Promise.resolve(r), `${name} added.`)
}
export async function saveSettings(_: Result, f: FormData): Promise<Result> {
  const open = Number(f.get('open')), close = Number(f.get('close')), days = f.getAll('days').map(Number), gst = Number(f.get('gst')), hold = Number(f.get('hold'))
  if (!(open < close)) return { error: 'Closing time must be after opening time.' }
  if (!days.length) return { error: 'Choose at least one open day.' }
  if (!(gst >= 0 && gst <= 50)) return { error: 'GST must be between 0 and 50.' }
  if (!Number.isInteger(hold) || hold < 5 || hold > 60) return { error: 'Payment time must be between 5 and 60 minutes.' }
  return edited((await userClient()).from('locations').update({ open_time: `${open}:00`, close_time: `${close}:00`, open_days: days, gst_percent: gst, prices_include_gst: f.get('included') === 'yes', hold_minutes: hold }).eq('id', f.get('id')).select('id'), 'Saved.', true)
}
export async function saveBillingSettings(_: Result, f: FormData): Promise<Result> {
  const gstin = text(f, 'gstin', 20).toUpperCase().replace(/\s/g, ''), prefix = text(f, 'prefix', 10).toUpperCase(), sac = text(f, 'sac', 10), due = Number(f.get('due_days')), stateCode = text(f, 'state_code', 4), state = text(f, 'state_name', 60), address = text(f, 'address', 400)
  if (gstin && !gstinValid(gstin)) return { error: 'This GSTIN is not valid. Please check it against the GST certificate.' }
  if (gstin && gstin.slice(0, 2) !== stateCode) return { error: 'The first two digits of the GSTIN must match the state code.' }
  if (!/^[A-Z0-9]{1,3}$/.test(prefix)) return { error: 'The invoice prefix is 1 to 3 letters or digits.' }
  if (!/^\d{4,8}$/.test(sac)) return { error: 'The SAC code is 4 to 8 digits.' }
  if (!/^\d\d$/.test(stateCode) || !state) return { error: 'Enter the state and its two-digit GST code.' }
  if (!address) return { error: 'Enter the address.' }
  if (!Number.isInteger(due) || due < 0 || due > 90) return { error: 'Days to pay must be between 0 and 90.' }
  return edited((await userClient()).from('locations').update({ legal_name: text(f, 'legal_name', 160) || null, gstin: gstin || null, invoice_prefix: prefix, sac_code: sac, due_days: due, state_code: stateCode, state_name: state, address }).eq('id', f.get('id')).select('id'))
}
export async function saveContractTerms(_: Result, f: FormData): Promise<Result> {
  const terms = text(f, 'terms', 20000)
  if (!terms) return { error: 'Enter the terms.' }
  return edited((await userClient()).from('locations').update({ contract_terms: terms }).eq('id', f.get('id')).select('id'), 'Saved. New contracts will use these terms.')
}
/** A new closed day does not cancel anything, so say when someone already booked it. */
async function onThatDay(day: string) {
  const { count } = await (await userClient()).from('bookings').select('id', { count: 'exact', head: true }).eq('status', 'confirmed').overlaps('during', dayRange(day))
  return count ? `Added. ${count === 1 ? '1 booking is' : `${count} bookings are`} already on this day. Find ${count === 1 ? 'it' : 'them'} under Bookings and offer another day.` : 'Added.'
}
export async function addClosure(_: Result, f: FormData): Promise<Result> {
  const day = text(f, 'day'), reason = text(f, 'reason', 120)
  if (!z.iso.date().safeParse(day).success || !reason) return { error: 'Choose a date and enter a reason.' }
  const r = await (await userClient()).from('closures').insert({ location_id: f.get('location'), day, reason }).select('day')
  return r.error?.code === '23505' ? { error: 'That date is already in the list.' } : edited(Promise.resolve(r), await onThatDay(day))
}
export async function removeClosure(_: Result, f: FormData) {
  return edited((await userClient()).from('closures').delete().eq('location_id', f.get('location')).eq('day', f.get('day')).select('day'), 'Removed.')
}

const role = z.enum(['member', 'reception', 'admin'])
export async function setRole(_: Result, f: FormData): Promise<Result> {
  const r = role.safeParse(f.get('role'))
  return r.success ? call('set_user_role', { p_user: f.get('id'), p_role: r.data }, 'Role changed.') : { error: 'Choose a role.' }
}
export async function addStaff(_: Result, f: FormData): Promise<Result> {
  if ((await getMe())?.role !== 'admin') return { error: 'You do not have permission to do that.' }
  const email = z.email().safeParse(text(f, 'email', 254).toLowerCase()), r = role.exclude(['member']).safeParse(f.get('role')), name = text(f, 'name', 120), password = String(f.get('password') ?? '')
  if (!name || !email.success || !r.success) return { error: 'Enter a name, a valid email and a role.' }
  if (password.length < 10) return { error: 'The password needs at least 10 characters.' }
  const admin = adminClient()
  const { data, error } = await admin.auth.admin.createUser({ email: email.data, password, email_confirm: true })
  if (error) return { error: error.code === 'email_exists' ? 'This email already has an account. Change its role in the list.' : 'Could not create the account: ' + error.message }
  return done((await admin.from('profiles').update({ role: r.data, full_name: name }).eq('id', data.user.id)).error, `${name} can now sign in at /staff/login/.`)
}
