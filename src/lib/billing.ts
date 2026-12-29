import 'server-only'
import { isoDay } from './format'
import { userClient } from './supabase/server'

export type InvoiceState = 'due' | 'overdue' | 'paid' | 'credited' | 'refund_due' | 'replaced' | 'credit_note'
export type Invoice = {
  id: string; number: string; kind: 'invoice' | 'credit_note'; issued_on: string; due_on: string; state: InvoiceState
  booking_id: string | null; membership_id: string | null; credits_id: string | null; replaced_by: string | null; reason: string | null
  seller: { name: string; brand: string; gstin: string | null; address: string; state: string; state_code: string }
  buyer_name: string; buyer_gstin: string | null; buyer_address: string | null; buyer_email: string | null
  lines: { description: string; sac: string; quantity: number; net_paise: number }[]
  gst_percent: number; net_paise: number; cgst_paise: number; sgst_paise: number; total_paise: number
  credited_paise: number; paid_paise: number; balance_paise: number
}
export type InvoicePayment = { id: string; kind: string; method: string; amount_paise: number; reference: string | null; created_at: string }

/** One invoice with its credit notes and payments. Row rules decide who can see it. */
export async function getInvoice(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null
  const db = await userClient()
  const { data, error } = await db.from('invoice_list').select('*').eq('id', id).maybeSingle()
  if (error) throw new Error(error.message)
  if (!data) return null
  const invoice = data as Invoice, other = invoice.credits_id ?? invoice.replaced_by
  const [credits, payments, related] = await Promise.all([
    db.from('invoices').select('id, number, total_paise, issued_on, reason').eq('credits_id', id).order('number'),
    db.from('payments').select('id, kind, method, amount_paise, reference, created_at').eq('invoice_id', id).order('created_at'),
    other ? db.from('invoices').select('id, number, issued_on').eq('id', other).maybeSingle() : null,
  ])
  const failed = credits.error ?? payments.error
  if (failed) throw new Error(failed.message)
  return { invoice, credits: credits.data!, payments: payments.data as InvoicePayment[], related: related?.data ?? null }
}

export type Membership = {
  id: string; ref: string; company_id: string; quote_id: string | null; description: string; quantity: number; price_paise: number; new_price_paise: number | null; new_price_from: string | null
  start_date: string; end_date: string; ended_on: string | null; months: number; room_hours: number; deposit_paise: number; terms: string; status: 'sent' | 'active' | 'cancelled'
  accepted_at: string | null; accepted_name: string | null; follow_up: string | null
  companies: { id: string; name: string; gstin: string | null; address: string | null; phone: string | null }
  membership_spaces: { active: boolean; spaces: { name: string } | null }[]
}
export const membershipFields = '*, companies(*), membership_spaces(active, spaces(name))'
export type MembershipState = 'sent' | 'cancelled' | 'upcoming' | 'active' | 'ended'
export function membershipState(m: Pick<Membership, 'status' | 'start_date' | 'end_date'>): MembershipState {
  const today = isoDay()
  if (m.status !== 'active') return m.status
  return m.end_date < today ? 'ended' : m.start_date > today ? 'upcoming' : 'active'
}
export const spaceNames = (m: Pick<Membership, 'membership_spaces'>) => m.membership_spaces.map(s => s.spaces?.name ?? '').sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).join(', ')

export type RoomHours = { membership_id: string; company_id: string; company: string; included: number; used: number; month_start: string; month_end: string }
export async function getRoomHours(on?: string): Promise<RoomHours[]> {
  const { data, error } = await (await userClient()).rpc('room_hours', { p_on: on ?? null })
  if (error) throw new Error(error.message)
  return data
}
