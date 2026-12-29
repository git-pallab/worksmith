'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'
import { ticketCategories } from '@/lib/desk'
import { call, text } from '@/lib/form'
import { normalizePhone } from '@/lib/lead-schema'
import { explain, type Result } from '@/lib/result'
import { userClient } from '@/lib/supabase/server'

// Used by customers, and by staff where noted. The database decides who may do what.

export async function inviteVisitor(_: Result, f: FormData): Promise<Result> {
  const name = text(f, 'name', 120), rawPhone = text(f, 'phone', 30), phone = rawPhone ? normalizePhone(rawPhone) : null, day = text(f, 'day'), time = text(f, 'time')
  if (!name) return { error: 'Enter the visitor’s name.' }
  if (rawPhone && !phone) return { error: 'Enter a valid phone number, or leave it empty.' }
  if (!z.iso.date().safeParse(day).success) return { error: 'Choose a date.' }
  if (time && !/^\d\d:\d\d$/.test(time)) return { error: 'Enter a valid time, or leave it empty.' }
  return call('invite_visitor', { p_name: name, p_phone: phone, p_day: day, p_time: time || null, p_purpose: text(f, 'purpose', 200) || null }, 'Invited. Reception will expect them.')
}
/** Also used by staff. */
export async function cancelVisitor(_: Result, f: FormData) { return call('cancel_visitor', { p_visitor: f.get('id') }, 'Cancelled.') }

/** Also used by staff, for issues they notice themselves. */
export async function openTicket(_: Result, f: FormData): Promise<Result> {
  const category = text(f, 'category'), subject = text(f, 'subject', 160), body = text(f, 'body', 4000)
  if (!ticketCategories.some(([k]) => k === category)) return { error: 'Choose what this is about.' }
  if (!subject || !body) return { error: 'Enter a subject and describe the problem.' }
  const { data, error } = await (await userClient()).rpc('open_ticket', { p_category: category, p_subject: subject, p_body: body })
  if (error) return { error: explain(error) }
  redirect(`${f.get('area') === 'staff' ? '/staff/tickets' : '/account/support'}/${data}/`)
}
/** Also used by staff, who can add notes the customer does not see. */
export async function replyTicket(_: Result, f: FormData): Promise<Result> {
  const body = text(f, 'body', 4000)
  if (!body) return { error: 'Write a message first.' }
  return call('reply_ticket', { p_ticket: f.get('id'), p_body: body, p_internal: f.get('send') === 'note' }, 'Sent.')
}
export async function closeTicket(_: Result, f: FormData) { return call('close_ticket', { p_ticket: f.get('id') }, 'Marked as solved.') }

export async function answerEvent(_: Result, f: FormData): Promise<Result> {
  if (f.get('answer') === 'leave') return call('leave_event', { p_event: f.get('id') }, 'Your place was given up.')
  return call('join_event', { p_event: f.get('id'), p_seats: Number(f.get('seats')) }, 'You are on the list. See you there!')
}
