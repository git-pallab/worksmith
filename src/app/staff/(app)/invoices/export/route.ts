import { requireAdmin } from '@/lib/auth'
import type { Invoice } from '@/lib/billing'
import { userClient } from '@/lib/supabase/server'

/** A leading = + - or @ would run as a formula in Excel, so such text gets a quote mark in front. */
const cell = (v: string | number | null) => {
  const s = typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? `'${v}` : String(v ?? '')
  return `"${s.replaceAll('"', '""')}"`
}
const rupees = (paise: number) => Number((paise / 100).toFixed(2))

export async function GET(request: Request) {
  await requireAdmin()
  const month = new URL(request.url).searchParams.get('month') ?? ''
  if (!/^20\d\d-(0[1-9]|1[0-2])$/.test(month)) return new Response('Choose a month.', { status: 400 })
  const [y, m] = month.split('-').map(Number), next = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10), db = await userClient(), rows: Invoice[] = []
  // The database returns at most 1000 rows at a time.
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from('invoice_list').select('*').gte('issued_on', `${month}-01`).lt('issued_on', next).order('issued_on').order('number').range(from, from + 999)
    if (error) throw new Error(error.message)
    rows.push(...(data as Invoice[]))
    if (data.length < 1000) break
  }
  const against = new Map<string, string>(), ids = [...new Set(rows.flatMap(r => r.credits_id ?? []))]
  for (let i = 0; i < ids.length; i += 100) {
    const { data, error } = await db.from('invoices').select('id, number').in('id', ids.slice(i, i + 100))
    if (error) throw new Error(error.message)
    for (const x of data) against.set(x.id, x.number)
  }
  const head = ['Number', 'Type', 'Date', 'Customer', 'GSTIN', 'Place of supply', 'SAC', 'GST %', 'Taxable value', 'CGST', 'SGST', 'Total', 'Against invoice', 'Status']
  const body = rows.map(r => [r.number, r.kind === 'credit_note' ? 'Credit note' : 'Invoice', r.issued_on, r.buyer_name, r.buyer_gstin, `${r.seller.state_code}-${r.seller.state}`, r.lines[0].sac, Number(r.gst_percent),
    ...[r.net_paise, r.cgst_paise, r.sgst_paise, r.total_paise].map(v => rupees(r.kind === 'credit_note' ? -v : v)), r.credits_id && (against.get(r.credits_id) ?? ''), r.kind === 'credit_note' ? '' : r.state])
  // The mark at the start makes Excel read the file as UTF-8.
  return new Response('\uFEFF' + [head, ...body].map(r => r.map(cell).join(',')).join('\r\n'), { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="worksmith-invoices-${month}.csv"`, 'cache-control': 'no-store' } })
}
