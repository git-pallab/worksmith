import Link from 'next/link'
import { acceptContract, saveCompany } from '@/app/customer-actions'
import { BillingFields } from '@/components/app/billing-fields'
import { Contract } from '@/components/app/contract'
import { ActionForm } from '@/components/app/form'
import { AccountTitle, Badge, Bar, btn, btnQuiet, Card, Empty, Field, input, textLink } from '@/components/app/kit'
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
  if (!company) return <><AccountTitle back={['Account', '/account/more/']}>Membership</AccountTitle><Empty>You have no membership yet. <Link href="/get-quote/" className={textLink}>Ask for a quote</Link> for a dedicated desk, cabin or virtual office.</Empty></>
  const owner = mine!.is_owner
  return (
    <>
      <AccountTitle back={['Account', '/account/more/']} here="Membership">{company.name}</AccountTitle>
      <div className={`grid items-start gap-4 sm:gap-5 ${owner ? 'lg:grid-cols-[1.3fr_1fr]' : 'max-w-2xl'}`}><div className="min-w-0 space-y-4 sm:space-y-5">
      {hours.map(h => <Card key={h.membership_id} title="Included room hours"><p className="mb-2"><strong className="text-2xl">{h.included - h.used}</strong> of {h.included} left until {fmtDate(h.month_end)}</p><Bar left={h.included - h.used} of={h.included} label={`${h.included - h.used} of ${h.included} hours left`} /><p className="mt-3 text-[0.95rem] text-body">Shared by your team. Choose a meeting or conference room and use the hours instead of paying.</p><Link href="/booking-space/?space=meeting-rooms" className={`${btn} mt-4`}>Book a room</Link></Card>)}
      {!owner && <p className="text-body">You are part of this team. The account owner manages the contract and invoices.</p>}
      {list.map(m => { const state = membershipState(m); return (
        <div key={m.id} className="space-y-4 sm:space-y-5"><Contract m={m} badge={<Badge value={state === 'sent' ? 'pending' : state} />} />
          {state === 'sent' && <Card title="Accept this contract"><ActionForm action={acceptContract} className="grid gap-4"><input type="hidden" name="id" value={m.id} /><label className="flex items-start gap-3"><input type="checkbox" name="agree" className="mt-0.5 size-5 shrink-0 accent-brand" /><span>I have read the terms above and accept them for {company.name}.</span></label><Field label="Type your full name"><input name="name" autoComplete="name" maxLength={120} className={input} /></Field><button className={btn}>Accept contract</button></ActionForm></Card>}</div>) })}
      </div>
      {owner && <div className="min-w-0 space-y-4 sm:space-y-5"><Card title="Your team"><p className="mb-3 text-[0.95rem] text-body">People you add can use the included room hours. They cannot see the contract or company invoices.</p><Team company={company.id} members={members.data as unknown as TeamMember[]} /></Card>
        <Card title="Billing details"><ActionForm action={saveCompany} className="grid gap-4"><input type="hidden" name="company" value={company.id} /><BillingFields value={{ billing_name: company.name, gstin: company.gstin, billing_address: company.address }} nameLabel="Name on invoices" /><button className={btnQuiet}>Save details</button></ActionForm></Card></div>}
      </div>
    </>
  )
}
