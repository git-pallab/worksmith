import { notFound } from 'next/navigation'
import { BillingFields } from '@/components/app/billing-fields'
import { ActionForm } from '@/components/app/form'
import { btn, Card, Field, input, PageTitle } from '@/components/app/kit'
import { requireAdmin } from '@/lib/auth'
import { fmtDate, isoDay } from '@/lib/format'
import { userClient } from '@/lib/supabase/server'
import { createMembership } from '../../../billing-actions'

type Space = { id: string; name: string; space_type: string; space_types: { name: string; checkout: string } }
type Lead = { name: string; email: string; company: string | null; phone: string | null; start_date: string | null }

export default async function NewMembership({ searchParams }: PageProps<'/staff/memberships/new'>) {
  await requireAdmin()
  const { quote } = await searchParams, db = await userClient(), today = isoDay()
  const [spaces, taken, q] = await Promise.all([
    db.from('spaces').select('id, name, space_type, space_types!inner(name, checkout)').eq('active', true).eq('space_types.checkout', 'quote').limit(1000),
    db.from('membership_spaces').select('space_id, memberships!inner(end_date, status)').eq('active', true).gte('memberships.end_date', today).limit(1000),
    typeof quote === 'string' ? db.from('quotes').select('*, leads(name, email, company, phone, start_date)').eq('id', quote).eq('status', 'accepted').maybeSingle() : null,
  ])
  const error = spaces.error ?? taken.error
  if (error) throw new Error(error.message)
  if (quote && !q?.data) notFound()
  const lead = q?.data?.leads as Lead | undefined, until = new Map<string, string>()
  const { data: company } = lead ? await db.from('company_members').select('companies(name, gstin, address)').eq('email', lead.email).eq('is_owner', true).maybeSingle() : { data: null }
  const known = company?.companies as unknown as { name: string; gstin: string | null; address: string | null } | undefined
  for (const t of taken.data as unknown as { space_id: string; memberships: { end_date: string } }[]) if ((until.get(t.space_id) ?? '') < t.memberships.end_date) until.set(t.space_id, t.memberships.end_date)
  const groups = Map.groupBy((spaces.data as unknown as Space[]).toSorted((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true })), s => s.space_types.name)
  return (
    <>
      <PageTitle path={[['Memberships', '/staff/memberships/']]} sub="This prepares a contract. The customer reads and accepts it in their account, and the first invoice is issued then. The contract uses the terms from Settings.">New membership</PageTitle>
      <ActionForm action={createMembership} className="grid items-start gap-5 xl:grid-cols-2">
        <Card title="Customer"><input type="hidden" name="quote" value={q?.data?.id ?? ''} /><div className="grid gap-4"><Field label="Contact name"><input name="contact" maxLength={120} defaultValue={lead?.name} className={input} /></Field><Field label="Email of the account owner"><input name="email" type="email" defaultValue={lead?.email} className={input} /></Field><Field label="Phone (optional)"><input name="phone" type="tel" defaultValue={lead?.phone ?? ''} className={input} /></Field><BillingFields nameLabel="Company, or the person's name" value={{ billing_name: known?.name ?? lead?.company ?? lead?.name, gstin: known?.gstin, billing_address: known?.address }} /></div></Card>
        <Card title="Contract"><div className="grid gap-4 sm:grid-cols-2">
          <Field label="What it covers" className="sm:col-span-2"><input name="description" maxLength={500} defaultValue={q?.data?.description} className={input} /></Field>
          <Field label="Price each per month, before GST (₹)"><input name="price" inputMode="decimal" defaultValue={q?.data ? q.data.unit_price_paise / 100 : ''} className={input} /></Field><Field label="Quantity"><input name="quantity" type="number" min={1} max={1000} defaultValue={q?.data?.quantity ?? 1} className={input} /></Field>
          <Field label="Start date"><input name="start" type="date" defaultValue={lead?.start_date && lead.start_date > today ? lead.start_date : today} className={input} /></Field><Field label="Term in months"><input name="months" type="number" min={1} max={60} defaultValue={11} className={input} /></Field>
          <Field label="Included room hours a month"><input name="room_hours" type="number" min={0} max={1000} defaultValue={0} className={input} /></Field><Field label="Refundable deposit (₹)"><input name="deposit" inputMode="decimal" defaultValue="0" className={input} /></Field>
          <p className="text-sm text-body sm:col-span-2">The deposit is shown on the contract. It is not a fee, so it is not on the invoices.</p></div></Card>
        <Card title="Assign desks or cabins" className="xl:col-span-2"><p className="mb-4 text-sm text-body">Leave empty for a virtual office, or when seats are not fixed.</p>{[...groups].map(([name, list]) => <fieldset key={name} className="mb-4"><legend className="mb-2 font-semibold">{name}</legend><div className="grid max-h-72 grid-cols-2 gap-x-4 overflow-y-auto rounded-lg border border-line p-3 sm:grid-cols-4 lg:grid-cols-6">{list.map(s => <label key={s.id} className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="spaces" value={s.id} className="size-5 shrink-0 accent-brand" /><span>{s.name}{until.has(s.id) && <span className="block text-xs text-warn">until {fmtDate(until.get(s.id)!)}</span>}</span></label>)}</div></fieldset>)}<button className={btn}>Create contract</button></Card>
      </ActionForm>
    </>
  )
}
