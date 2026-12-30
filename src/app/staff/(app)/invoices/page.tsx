import Link from 'next/link'
import { ActionForm } from '@/components/app/form'
import { InvoiceList, invoiceRow } from '@/components/app/invoice-list'
import { btn, btnDark, btnQuiet, Card, Field, input, PageTitle, Tabs } from '@/components/app/kit'
import { Icon } from '@/components/icon'
import { requireStaff } from '@/lib/auth'
import { isoDay } from '@/lib/format'
import { userClient } from '@/lib/supabase/server'
import { runBilling } from '../../billing-actions'

const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : '')
const tabs: Record<string, [string, string[]]> = { '': ['All', []], unpaid: ['Unpaid', ['due', 'overdue']], overdue: ['Overdue', ['overdue']], refund: ['Refund due', ['refund_due']], paid: ['Paid', ['paid']], credit: ['Credit notes', ['credit_note']] }

export default async function Invoices({ searchParams }: PageProps<'/staff/invoices'>) {
  const me = await requireStaff(), p = await searchParams
  const show = one(p.show) in tabs ? one(p.show) : '', q = one(p.q).replace(/[^\p{L}\p{N}@.+\-/ ]/gu, '').trim(), states = tabs[show][1]
  let query = (await userClient()).from('invoice_list').select(invoiceRow).order('issued_on', { ascending: false }).order('number', { ascending: false }).limit(100)
  if (states.length) query = query.in('state', states)
  if (q) query = query.or(['number', 'buyer_name', 'buyer_email', 'buyer_gstin'].map(c => `${c}.ilike."%${q}%"`).join(','))
  const { data, error } = await query
  if (error) throw new Error(error.message)
  return (
    <>
      <PageTitle action={<Link href="/staff/invoices/new/" className={btn}><Icon name="plus" className="size-4.5" />New invoice</Link>}>Invoices</PageTitle>
      <Tabs current={show} items={Object.entries(tabs).map(([key, [label]]) => ({ key, label, href: `/staff/invoices/${key && `?show=${key}`}` }))} />
      <form className="mb-4 flex max-w-2xl gap-2"><input type="hidden" name="show" value={show} /><input name="q" defaultValue={q} aria-label="Invoice number, customer, email or GSTIN" placeholder="Invoice number, customer, email or GSTIN" className={input} /><button className={btnDark}>Search</button></form>
      <InvoiceList rows={data as never} base="/staff/invoices/" empty="No invoices here." />
      {data.length === 100 && <p className="mt-4 text-sm text-body">Showing the latest 100. Use the search to narrow the list.</p>}
      {me.role === 'admin' && <div className="mt-8 grid items-start gap-5 xl:grid-cols-2">
        <Card title="Monthly invoices"><p className="mb-4 text-sm text-body">Membership invoices are issued automatically every night. You can also issue everything that is due now.</p><ActionForm action={runBilling}><button className={btnQuiet}>Issue due invoices now</button></ActionForm></Card>
        <Card title="For your accountant"><form action="/staff/invoices/export/" className="grid items-end gap-3 sm:grid-cols-[1fr_auto]"><Field label="Month"><input name="month" type="month" defaultValue={isoDay().slice(0, 7)} max={isoDay().slice(0, 7)} className={input} /></Field><button className={btnQuiet}>Download as CSV</button></form></Card>
      </div>}
    </>
  )
}
