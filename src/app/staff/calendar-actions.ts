'use server'

import { z } from 'zod'
import { requireStaff } from '@/lib/auth'
import type { ChangeCheck, Customer, Draft } from '@/lib/calendar'
import { call, done, text } from '@/lib/form'
import { hh } from '@/lib/hours'
import { explain, type Result } from '@/lib/result'
import { userClient } from '@/lib/supabase/server'

const hour = z.number().int().min(0).max(24).optional()
const draft = z.object({ space: z.uuid().optional(), day: z.iso.date(), end: z.iso.date().optional(), from: hour, to: hour })
const changeArgs = (id: string, raw: Draft) => {
  const d = draft.safeParse(raw)
  if (!z.uuid().safeParse(id).success || !d.success) return null
  const { space, day, end, from, to } = d.data
  return { p_booking: id, p_start: day, p_end: end ?? null, p_from: from === undefined ? null : hh(from), p_to: to === undefined ? null : hh(to), p_space: space ?? null }
}

export async function checkChange(id: string, d: Draft): Promise<{ error?: string; check?: ChangeCheck }> {
  const args = changeArgs(id, d)
  if (!args) return { error: 'Please check the date and time.' }
  const { data, error } = await (await userClient()).rpc('change_booking', { ...args, p_check: true })
  return error ? { error: explain(error) } : { check: data }
}
export async function changeBooking(id: string, d: Draft, keepPrice: boolean): Promise<Result> {
  const args = changeArgs(id, d)
  if (!args) return { error: 'Please check the date and time.' }
  return call('change_booking', { ...args, p_keep_price: keepPrice }, 'Saved.')
}
export async function decideChange(_: Result, f: FormData): Promise<Result> {
  const approve = f.get('answer') === 'approve'
  return call('decide_change', { p_request: f.get('id'), p_approve: approve, p_keep_price: f.get('price') === 'keep', p_note: text(f, 'note') || null }, approve ? 'Booking changed.' : 'Declined.')
}

export async function setNoShow(_: Result, f: FormData) { return call('set_no_show', { p_booking: f.get('id'), p_on: f.get('on') === 'yes' }, 'Saved.') }
export async function addBookingNote(_: Result, f: FormData) { return call('add_booking_note', { p_booking: f.get('id'), p_note: text(f, 'note') }, 'Note added.') }

export async function blockSpace(_: Result, f: FormData): Promise<Result> {
  const from = text(f, 'from'), to = text(f, 'to'), at = /^\d{4}-\d\d-\d\dT\d\d:\d\d$/
  if (!at.test(from) || !at.test(to)) return { error: 'Choose when it starts and ends.' }
  const { data, error } = await (await userClient()).rpc('block_space', { p_space: f.get('space'), p_from: `${from}:00+05:30`, p_to: `${to}:00+05:30`, p_reason: text(f, 'reason', 120) })
  return done(error, data ? `Marked as out of use. ${data === 1 ? '1 booking is' : `${data} bookings are`} already made for that time and need${data === 1 ? 's' : ''} another place.` : 'Marked as out of use.')
}
export async function unblockSpace(_: Result, f: FormData) { return call('unblock_space', { p_block: f.get('id') }, 'Back in use.') }

/** People who booked before, so reception does not have to type everything again. */
export async function findCustomers(raw: string): Promise<Customer[]> {
  await requireStaff()
  const q = raw.replace(/[^\p{L}\p{N}@.+\- ]/gu, '').trim().slice(0, 60)
  if (q.length < 2) return []
  const { data, error } = await (await userClient()).from('bookings').select('customer_name, customer_phone, customer_email').or(['customer_name', 'customer_email', 'customer_phone'].map(c => `${c}.ilike."%${q}%"`).join(',')).order('created_at', { ascending: false }).limit(200)
  if (error) return []
  const people = new Map<string, Customer>()
  for (const b of data) {
    const key = b.customer_email ?? `${b.customer_name.toLowerCase()} ${b.customer_phone ?? ''}`, known = people.get(key)
    if (known) known.visits++
    else people.set(key, { name: b.customer_name, phone: b.customer_phone ?? '', email: b.customer_email ?? '', visits: 1 })
  }
  return [...people.values()].slice(0, 5)
}
