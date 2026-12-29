import Link from 'next/link'
import { acceptContract, saveCompany } from '@/app/customer-actions'
import { BillingFields } from '@/components/app/billing-fields'
import { Contract } from '@/components/app/contract'
import { ActionForm } from '@/components/app/form'
import { Badge, btn, btnQuiet, Card, Empty, Field, input, PageTitle } from '@/components/app/kit'
import { Team, type TeamMember } from '@/components/app/team'
import { requireMe } from '@/lib/auth'
import { getRoomHours, membershipFields, membershipState, type Membership } from '@/lib/billing'
import { fmtDate } from '@/lib/format'
import { userClient } from '@/lib/supabase/server'

export default async function MembershipPage() {
  const me = await requireMe('/account/membership/'), db = await userClient()
  const [{ data, error }, members, hours] = await Promise.all([
    db.from('memberships').select(membershipFields).order('start_date', { ascending: false }), db.from('company_members').select('company_id, email, name, is_owner, companies(id, name, gstin, address)'), getRoomHours(),
  ])
  const failed = error ?? members.error
  if (failed) throw new Error(failed.message)
  const list = data as unknown as Membership[], mine = members.data!.find(m => m.email === me.email.toLowerCase())
  const company = mine?.companies as unknown as { id: string; name: string; gstin: string | null; address: string | null } | undefined
  if (!company) return <><PageTitle>Membership</PageTitle><Empty>You have no membership yet. <Link href="/get-quote/" className="font-semibold text-brand underline">Ask for a quote</Link> for a dedicated desk, cabin or virtual office.</Empty></>
  return (
    <div className="space-y-5">
      <PageTitle>{company.name}</PageTitle>
      {hours.map(h => <Card key={h.membership_id} title="Included room hours"><p><strong className="text-3xl">{h.included - h.used}</strong> of {h.included} left until {fmtDate(h.month_end)}</p><p className="mt-2 text-sm text-body">Shared by your team. Choose a meeting or conference room and use the hours instead of paying.</p><Link href="/booking-space/?space=meeting-rooms" className={`${btn} mt-4`}>Book a room</Link></Card>)}
      {!mine!.is_owner && <p className="text-body">You are part of this team. The account owner manages the contract and invoices.</p>}
      {list.map(m => { const state = membershipState(m); return (
        <div key={m.id} className="space-y-3"><div className="flex items-center justify-between"><h2 className="text-lg">{m.description}</h2><Badge value={state === 'sent' ? 'pending' : state} /></div><Contract m={m} />
          {state === 'sent' && <Card title="Accept this contract"><ActionForm action={acceptContract} className="grid gap-4"><input type="hidden" name="id" value={m.id} /><label className="flex items-start gap-3"><input type="checkbox" name="agree" className="mt-0.5 size-5 shrink-0 accent-brand" /><span>I have read the terms above and accept them for {company.name}.</span></label><Field label="Type your full name"><input name="name" autoComplete="name" maxLength={120} className={input} /></Field><button className={btn}>Accept contract</button></ActionForm></Card>}</div>) })}
      {mine!.is_owner && <><Card title="Your team"><p className="mb-3 text-sm text-body">People you add can use the included room hours. They cannot see the contract or company invoices.</p><Team company={company.id} members={members.data as unknown as TeamMember[]} /></Card>
        <Card title="Billing details"><ActionForm action={saveCompany} className="grid gap-4"><input type="hidden" name="company" value={company.id} /><BillingFields value={{ billing_name: company.name, gstin: company.gstin, billing_address: company.address }} nameLabel="Name on invoices" /><button className={btnQuiet}>Save details</button></ActionForm></Card></>}
    </div>
  )
}
