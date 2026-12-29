import 'server-only'
import { revalidatePath } from 'next/cache'
import { gstinValid } from './gst'
import { explain, type Result } from './result'
import { userClient } from './supabase/server'

export const text = (f: FormData, k: string, max = 1000) => String(f.get(k) ?? '').trim().slice(0, max)
/** Rupees typed by a person, to whole paise. Null when it is not a valid amount. */
export function paise(raw: string) {
  const v = raw.replace(/[,₹\s]/g, '')
  return /^\d{1,7}(\.\d{1,2})?$/.test(v) ? Math.round(Number(v) * 100) : null
}
export async function done(error: { message: string; code?: string } | null, ok: string): Promise<Result> {
  if (error) return { error: explain(error) }
  revalidatePath('/staff', 'layout')
  revalidatePath('/account', 'layout')
  return { ok }
}
export async function call(fn: string, args: object, ok: string) {
  return done((await (await userClient()).rpc(fn, args)).error, ok)
}
/** For direct edits: row rules silently skip rows a person may not change, so check that one did. */
export async function edited(q: PromiseLike<{ data: unknown[] | null; error: { message: string; code?: string } | null }>, ok = 'Saved.', site = false): Promise<Result> {
  const { data, error } = await q
  if (error) return { error: explain(error) }
  if (!data?.length) return { error: 'You do not have permission to change this.' }
  if (site) revalidatePath('/', 'layout')
  return done(null, ok)
}

export type Billing = { name: string; gstin: string; address: string }
/** Who an invoice is made out to. With a GSTIN, tax rules also need the business name and address. */
export function readBilling(f: { get(k: string): unknown }, nameRequired = false): Billing | { error: string } {
  const v = (k: string, max: number) => String(f.get(k) ?? '').trim().slice(0, max)
  const name = v('billing_name', 160), gstin = v('gstin', 20).toUpperCase().replace(/\s/g, ''), address = v('billing_address', 400)
  if (gstin && !gstinValid(gstin)) return { error: 'This GSTIN is not valid. Please check it against your GST certificate.' }
  if (gstin && (!name || !address)) return { error: 'An invoice with a GSTIN also needs the business name and address.' }
  if (nameRequired && !name) return { error: 'Enter the name for the invoice.' }
  return { name, gstin, address }
}
