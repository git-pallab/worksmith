'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { call, paise, readBilling, text } from '@/lib/form'
import { normalizePhone } from '@/lib/lead-schema'
import { explain, type Result } from '@/lib/result'
import { userClient } from '@/lib/supabase/server'

// As in actions.ts, the database checks the person's role on every call.

const email = (f: FormData) => { const v = z.email().safeParse(text(f, 'email', 254).toLowerCase()); return v.success ? v.data : null }
const day = (f: FormData, k: string) => { const v = z.iso.date().safeParse(f.get(k)); return v.success ? v.data : null }
const whole = (f: FormData, k: string, min: number, max: number) => { const n = Number(text(f, k) || NaN); return Number.isInteger(n) && n >= min && n <= max ? n : null }

/** Runs a function that returns the id of something new, then opens its page. */
async function openNew(fn: string, args: object, path: string): Promise<Result> {
  const { data, error } = await (await userClient()).rpc(fn, args)
  if (error) return { error: explain(error) }
  revalidatePath('/staff', 'layout')
  redirect(`${path}${data}/`)
}

export async function createMembership(_: Result, f: FormData): Promise<Result> {
  const b = readBilling(f, true), e = email(f), price = paise(text(f, 'price')), deposit = paise(text(f, 'deposit') || '0')
  const quantity = whole(f, 'quantity', 1, 1000), months = whole(f, 'months', 1, 60), hours = whole(f, 'room_hours', 0, 1000), start = day(f, 'start')
  const phone = text(f, 'phone') ? normalizePhone(text(f, 'phone')) : ''
  if ('error' in b) return b
  if (!e) return { error: 'Enter a valid email address for the account owner.' }
  if (phone === null) return { error: 'Enter a valid phone number.' }
  if (!text(f, 'description')) return { error: 'Describe what the membership covers.' }
  if (price === null) return { error: 'Enter a valid price.' }
  if (deposit === null) return { error: 'Enter a valid deposit.' }
  if (!quantity) return { error: 'Quantity must be between 1 and 1000.' }
  if (!start) return { error: 'Choose a start date.' }
  if (!months) return { error: 'The term must be between 1 and 60 months.' }
  if (hours === null) return { error: 'Included room hours must be between 0 and 1000.' }
  return openNew('create_membership', { p: { quote: text(f, 'quote') || null, email: e, contact: text(f, 'contact', 120), company: b.name, gstin: b.gstin, address: b.address, phone, description: text(f, 'description', 500), quantity, price_paise: price, start, months, room_hours: hours, deposit_paise: deposit, spaces: f.getAll('spaces') } }, '/staff/memberships/')
}
export async function markSigned(_: Result, f: FormData): Promise<Result> {
  const name = text(f, 'name', 120)
  return name ? call('accept_contract', { p_membership: f.get('id'), p_name: name }, 'Membership is active and the first invoice is issued.') : { error: 'Enter the name of the person who signed.' }
}
export async function renewMembership(_: Result, f: FormData): Promise<Result> {
  const months = whole(f, 'months', 1, 60), price = paise(text(f, 'price'))
  if (!months) return { error: 'The term must be between 1 and 60 months.' }
  if (price === null) return { error: 'Enter a valid price.' }
  return call('renew_membership', { p_membership: f.get('id'), p_months: months, p_price_paise: price }, 'Renewed.')
}
export async function endMembership(_: Result, f: FormData): Promise<Result> {
  return call('end_membership', { p_membership: f.get('id'), p_on: day(f, 'on'), p_reason: text(f, 'reason', 500) || null }, 'Saved.')
}
export async function setFollowUp(_: Result, f: FormData) { return call('set_follow_up', { p_membership: f.get('id'), p_note: text(f, 'note') }, 'Saved.') }

export async function createInvoice(_: Result, f: FormData): Promise<Result> {
  const b = readBilling(f, true), e = email(f)
  if ('error' in b) return b
  if (text(f, 'email') && !e) return { error: 'Enter a valid email address.' }
  const names = f.getAll('line'), counts = f.getAll('quantity'), prices = f.getAll('price'), lines = []
  for (const [i, raw] of names.entries()) {
    const description = String(raw).trim(), price = String(prices[i] ?? '').trim()
    if (!description && !price) continue
    const unit = paise(price), quantity = Number(counts[i])
    if (!description || !unit || !Number.isInteger(quantity) || quantity < 1 || quantity > 1000) return { error: 'Each line needs a description, a quantity and a price.' }
    lines.push({ description, quantity, unit_paise: unit })
  }
  if (!lines.length) return { error: 'Add at least one line.' }
  return openNew('create_invoice', { p: { quote: text(f, 'quote') || null, name: b.name, email: e, gstin: b.gstin, address: b.address, due: day(f, 'due'), lines } }, '/staff/invoices/')
}
export async function runBilling(): Promise<Result> {
  const { data, error } = await (await userClient()).rpc('run_billing')
  if (error) return { error: explain(error) }
  revalidatePath('/staff', 'layout')
  return { ok: data ? `${data} invoice${data === 1 ? '' : 's'} issued.` : 'Everything due is already invoiced.' }
}
export async function recordInvoicePayment(_: Result, f: FormData): Promise<Result> {
  const amount = paise(text(f, 'amount'))
  return amount ? call('record_invoice_payment', { p_invoice: f.get('id'), p_method: f.get('method'), p_amount_paise: amount, p_reference: text(f, 'reference', 120) }, 'Payment recorded.') : { error: 'Enter a valid amount.' }
}
export async function creditInvoice(_: Result, f: FormData): Promise<Result> {
  const amount = paise(text(f, 'amount')), reason = text(f, 'reason', 500)
  if (!amount) return { error: 'Enter a valid amount.' }
  if (!reason) return { error: 'Enter a reason. It is printed on the credit note.' }
  return call('credit_invoice', { p_invoice: f.get('id'), p_amount_paise: amount, p_reason: reason, p_refund_method: text(f, 'refund_method') || null }, 'Credit note issued.')
}
export async function refundInvoice(_: Result, f: FormData) { return call('refund_invoice', { p_invoice: f.get('id'), p_method: f.get('method'), p_reference: text(f, 'reference', 120) }, 'Refund recorded.') }
export async function reissueInvoice(_: Result, f: FormData): Promise<Result> {
  const b = readBilling(f, true)
  return 'error' in b ? b : openNew('reissue_invoice', { p_invoice: f.get('id'), p_name: b.name, p_gstin: b.gstin || null, p_address: b.address || null }, '/staff/invoices/')
}
