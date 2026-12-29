'use server'

import { z } from 'zod'
import { getMe } from '@/lib/auth'
import { call, edited, text } from '@/lib/form'
import { normalizePhone } from '@/lib/lead-schema'
import type { Result } from '@/lib/result'
import { userClient } from '@/lib/supabase/server'

// The database checks the person's role on every one of these calls.

export async function memberCheckIn(_: Result, f: FormData) { return call('member_check_in', { p_company: f.get('company'), p_email: f.get('email') }, 'Checked in.') }

export async function logVisitor(_: Result, f: FormData): Promise<Result> {
  const name = text(f, 'name', 120), host = text(f, 'host', 200), raw = text(f, 'phone', 30), phone = raw ? normalizePhone(raw) : null
  if (!name || !host) return { error: 'Enter the visitor’s name and who they are meeting.' }
  if (raw && !phone) return { error: 'Enter a valid phone number, or leave it empty.' }
  return call('log_visitor', { p_name: name, p_phone: phone, p_host: host, p_purpose: text(f, 'purpose', 200) || null }, `${name} is logged as inside.`)
}
export async function visitorArrived(_: Result, f: FormData) { return call('visitor_arrived', { p_visitor: f.get('id') }, 'Marked as arrived.') }
export async function visitorLeft(_: Result, f: FormData) { return call('visitor_left', { p_visitor: f.get('id') }, 'Marked as left.') }

export async function updateTicket(_: Result, f: FormData): Promise<Result> {
  const status = z.enum(['open', 'answered', 'resolved']).safeParse(f.get('status'))
  if (!status.success) return { error: 'Choose a status.' }
  return call('update_ticket', { p_ticket: f.get('id'), p_status: status.data, p_assigned: text(f, 'assigned') || null }, 'Saved.')
}

const audience = z.enum(['everyone', 'members'])
export async function saveAnnouncement(_: Result, f: FormData): Promise<Result> {
  const title = text(f, 'title', 160), body = text(f, 'body', 4000), who = audience.safeParse(f.get('audience')), from = z.iso.date().safeParse(f.get('from')), until = text(f, 'until')
  if (!title || !body) return { error: 'Enter a title and a message.' }
  if (!who.success || !from.success || (until && !z.iso.date().safeParse(until).success)) return { error: 'Please check the dates.' }
  if (until && until < from.data) return { error: 'The last day must be on or after the first day.' }
  const db = await userClient(), values = { title, body, audience: who.data, show_from: from.data, show_until: until || null }, id = f.get('id')
  return id ? edited(db.from('announcements').update(values).eq('id', id).select('id')) : edited(db.from('announcements').insert({ ...values, created_by: (await getMe())?.id }).select('id'), 'Published.')
}
export async function deleteAnnouncement(_: Result, f: FormData) {
  return edited((await userClient()).from('announcements').delete().eq('id', f.get('id')).select('id'), 'Deleted.')
}

const localTime = /^\d{4}-\d\d-\d\dT\d\d:\d\d$/
export async function saveEvent(_: Result, f: FormData): Promise<Result> {
  const title = text(f, 'title', 160), description = text(f, 'description', 4000), place = text(f, 'place', 160), start = text(f, 'start'), end = text(f, 'end'), raw = text(f, 'seats'), seats = raw ? Number(raw) : null, who = audience.safeParse(f.get('audience'))
  if (!title || !description || !place) return { error: 'Enter a title, a description and a place.' }
  if (!localTime.test(start) || !localTime.test(end)) return { error: 'Choose when it starts and ends.' }
  if (end <= start) return { error: 'The end must be after the start.' }
  if (seats !== null && (!Number.isInteger(seats) || seats < 1 || seats > 1000)) return { error: 'Seats must be between 1 and 1000, or empty for no limit.' }
  if (!who.success) return { error: 'Choose who can come.' }
  const db = await userClient(), id = f.get('id'), values = { title, description, place, starts_at: `${start}:00+05:30`, ends_at: `${end}:00+05:30`, seats, audience: who.data }
  if (id) return edited(db.from('events').update(values).eq('id', id).is('cancelled_at', null).select('id'))
  if (Date.parse(values.starts_at) < Date.now()) return { error: 'Choose a start time in the future.' }
  return edited(db.from('events').insert({ ...values, created_by: (await getMe())?.id }).select('id'), 'Published.')
}
export async function cancelEvent(_: Result, f: FormData) {
  return edited((await userClient()).from('events').update({ cancelled_at: new Date().toISOString() }).eq('id', f.get('id')).is('cancelled_at', null).select('id'), 'Event cancelled.')
}
