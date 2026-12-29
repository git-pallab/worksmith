import { notFound } from 'next/navigation'
import { BillingFields } from '@/components/app/billing-fields'
import { ActionForm } from '@/components/app/form'
import { btn, Card, Field, input, PageTitle } from '@/components/app/kit'
import { requireStaff } from '@/lib/auth'
import { isoDay } from '@/lib/format'
import { userClient } from '@/lib/supabase/server'
import { createInvoice } from '../../../billing-actions'

export default async function NewInvoice({ searchParams }: PageProps<'/staff/invoices/new'>) {
  await requireStaff()
  const { quote } = await searchParams, db = await userClient()
  const [{ data: loc, error }, q] = await Promise.all([
    db.from('locations').select('due_days, gst_percent').order('slug').limit(1).single(),
    typeof quote === 'string' ? db.from('quotes').select('*, leads(name, email, company)').eq('id', quote).eq('status', 'accepted').maybeSingle() : null,
  ])
  if (error) throw new Error(error.message)
  if (quote && !q?.data) notFound()
  const lead = q?.data?.leads as { name: string; email: string; company: string | null } | undefined
  return (
    <>
      <PageTitle>New invoice</PageTitle>
      <p className="mb-6 max-w-2xl text-body">For services outside bookings and memberships, which are invoiced automatically. An issued invoice cannot be edited, so please check it first.</p>
      <ActionForm action={createInvoice} className="grid items-start gap-5 xl:grid-cols-[1fr_1.6fr]">
        <Card title="Customer"><div className="grid gap-4"><input type="hidden" name="quote" value={q?.data?.id ?? ''} /><BillingFields nameLabel="Name on the invoice" value={{ billing_name: lead?.company ?? lead?.name }} /><Field label="Email (they see the invoice after signing in with it)"><input name="email" type="email" defaultValue={lead?.email} className={input} /></Field></div></Card>
        <Card title="Lines"><div className="space-y-5">{Array.from({ length: 5 }, (_, i) => <div key={i} className="grid grid-cols-2 gap-3 sm:grid-cols-[3fr_1fr_1.4fr]"><Field label={`Description ${i + 1}`} className="col-span-2 sm:col-span-1"><input name="line" maxLength={500} defaultValue={i === 0 ? q?.data?.description : ''} className={input} /></Field><Field label="Quantity"><input name="quantity" type="number" min={1} max={1000} defaultValue={i === 0 ? q?.data?.quantity ?? 1 : 1} className={input} /></Field><Field label="Price each (₹)"><input name="price" inputMode="decimal" defaultValue={i === 0 && q?.data ? q.data.unit_price_paise / 100 : ''} className={input} /></Field></div>)}
          <p className="text-sm text-body">Prices are before GST. {Number(loc.gst_percent)}% GST is added.</p>
          <Field label="Due date" className="max-w-xs"><input name="due" type="date" min={isoDay()} defaultValue={isoDay(new Date(Date.now() + loc.due_days * 864e5))} className={input} /></Field><button className={btn}>Issue invoice</button></div></Card>
      </ActionForm>
    </>
  )
}
