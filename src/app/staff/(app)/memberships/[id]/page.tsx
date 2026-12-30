import { notFound } from 'next/navigation'
import { Contract } from '@/components/app/contract'
import { BillingFields } from '@/components/app/billing-fields'
import { ActionForm } from '@/components/app/form'
import { InvoiceList, invoiceRow } from '@/components/app/invoice-list'
import { Badge, Bar, btn, btnDanger, btnQuiet, Card, Field, input, Note, PageTitle } from '@/components/app/kit'
import { Team, type TeamMember } from '@/components/app/team'
import { saveCompany } from '@/app/customer-actions'
import { requireStaff } from '@/lib/auth'
import { getRoomHours, membershipFields, membershipState, type Membership } from '@/lib/billing'
import { fmtBoth, fmtDate, isoDay, words } from '@/lib/format'
import { userClient } from '@/lib/supabase/server'
import { endMembership, markSigned, renewMembership, setFollowUp } from '../../../billing-actions'

type Event = { id: number; event: string; detail: Record<string, string | number | null>; created_at: string; profiles: { full_name: string | null } | null }

export default async function MembershipPage({ params }: PageProps<'/staff/memberships/[id]'>) {
  const me = await requireStaff(), { id } = await params, db = await userClient(), admin = me.role === 'admin'
  const { data } = await db.from('memberships').select(membershipFields).eq('id', id).maybeSingle()
  if (!data) notFound()
  const m = data as unknown as Membership, state = membershipState(m), hidden = <input type="hidden" name="id" value={id} />
  const [team, invoices, events, hours] = await Promise.all([
    db.from('company_members').select('email, name, is_owner').eq('company_id', m.company_id), db.from('invoice_list').select(invoiceRow).eq('membership_id', id).order('issued_on', { ascending: false }).order('number', { ascending: false }).limit(100),
    db.from('membership_events').select('id, event, detail, created_at, profiles(full_name)').eq('membership_id', id).order('id', { ascending: false }), getRoomHours(),
  ])
  const error = team.error ?? invoices.error ?? events.error
  if (error) throw new Error(error.message)
  const h = hours.find(x => x.membership_id === id), today = isoDay(), running = state === 'active' || state === 'upcoming'
  const renewable = m.status === 'active' && !m.ended_on && !(m.new_price_from && m.new_price_from > today) && m.end_date >= isoDay(new Date(Date.now() - 30 * 864e5))
  return (
    <>
      <PageTitle path={[['Memberships', '/staff/memberships/']]} here={m.ref} sub={`${m.description}, since ${fmtDate(m.start_date)}`} action={<Badge value={state === 'sent' ? 'pending' : state} />}>{m.companies.name}</PageTitle>
      {state === 'sent' && <Note className="mb-5" icon="clock">Waiting for the customer to accept. They sign in with {(team.data as TeamMember[]).find(t => t.is_owner)?.email} and open Membership.</Note>}
      <div className="grid items-start gap-5 xl:grid-cols-[1.5fr_1fr]">
        <div className="min-w-0 space-y-5"><Contract m={m} />
        <Card title="Team"><Team company={m.company_id} members={team.data as TeamMember[]} /></Card>
        <InvoiceList title="Invoices" rows={invoices.data as never} base="/staff/invoices/" empty="No invoices yet." />
        </div>
        <div className="min-w-0 space-y-5">
          {h && <Card title="Included room hours"><p className="mb-2"><strong className="text-2xl">{h.included - h.used}</strong> of {h.included} left until {fmtDate(h.month_end)}</p><Bar left={h.included - h.used} of={h.included} label={`${h.included - h.used} of ${h.included} hours left`} /></Card>}
          <Card title="Renewal follow-up"><ActionForm action={setFollowUp} className="grid gap-3">{hidden}<Field label="Note for the team, shown in the list"><textarea key={m.follow_up} name="note" rows={2} maxLength={1000} defaultValue={m.follow_up ?? ''} className={input} /></Field><button className={btnQuiet}>Save note</button></ActionForm></Card>
          {admin && state === 'sent' && <Card title="Signed on paper?"><ActionForm action={markSigned} confirm="Start this membership and issue the first invoice?" className="grid gap-3">{hidden}<Field label="Name of the person who signed"><input name="name" maxLength={120} className={input} /></Field><button className={btn}>Mark as signed</button></ActionForm></Card>}
          {admin && renewable && <Card title="Renew"><ActionForm action={renewMembership} confirm="Renew this membership?" className="grid gap-3 sm:grid-cols-2">{hidden}<Field label="Add months"><input name="months" type="number" min={1} max={60} defaultValue={11} className={input} /></Field><Field label="New price each per month (₹)"><input name="price" inputMode="decimal" defaultValue={(m.new_price_paise ?? m.price_paise) / 100} className={input} /></Field><p className="text-sm text-body sm:col-span-2">The new term starts the day after {fmtDate(m.end_date)}. The new price applies from then.</p><button className={`${btn} sm:col-span-2`}>Renew</button></ActionForm></Card>}
          {admin && (running || state === 'sent') && <Card title={state === 'sent' ? 'Withdraw this contract' : 'End early'}><ActionForm action={endMembership} confirm={state === 'sent' ? 'Withdraw this contract?' : 'End this membership early?'} className="grid gap-3">{hidden}{running && <Field label="Last day"><input name="on" type="date" min={m.start_date > today ? m.start_date : today} max={m.end_date} className={input} /></Field>}<Field label="Reason"><input name="reason" maxLength={500} className={input} /></Field>{running && <p className="text-sm text-body">The month already invoiced is not reduced. Issue a credit note if you agreed to refund part of it.</p>}<button className={btnDanger}>{state === 'sent' ? 'Withdraw' : 'End membership'}</button></ActionForm></Card>}
        {admin && <Card title="Billing details"><ActionForm action={saveCompany} className="grid gap-3"><input type="hidden" name="company" value={m.company_id} /><BillingFields nameLabel="Company, or the person's name" value={{ billing_name: m.companies.name, gstin: m.companies.gstin, billing_address: m.companies.address }} /><button className={btnQuiet}>Save details</button></ActionForm></Card>}
        <Card title="History"><ul className="space-y-3 text-[0.95rem]">{(events.data as unknown as Event[]).map(e => <li key={e.id}><span className="block font-semibold">{words(e.event)}{e.detail.months && ` for ${e.detail.months} months`}{e.detail.on && ` on ${fmtDate(String(e.detail.on))}`}{e.detail.reason && `: ${e.detail.reason}`}</span><span className="text-sm text-body">{fmtBoth(e.created_at)}{e.profiles?.full_name && `, ${e.profiles.full_name}`}</span></li>)}</ul></Card>
        </div>
      </div>
    </>
  )
}
