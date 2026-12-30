import Link from 'next/link'
import { signOut } from '@/app/customer-actions'
import { AccountTitle, Avatar, btnQuiet, Chip, List, ListLink } from '@/components/app/kit'
import { Icon } from '@/components/icon'
import { requireMe } from '@/lib/auth'
import { money } from '@/lib/format'
import { userClient } from '@/lib/supabase/server'

export default async function Account() {
  const me = await requireMe('/account/more/'), db = await userClient()
  const [team, due] = await Promise.all([db.from('company_members').select('is_owner, companies(name)').eq('email', me.email.toLowerCase()).maybeSingle(), db.from('invoice_list').select('balance_paise').in('state', ['due', 'overdue']).limit(200)])
  if (due.error) throw new Error(due.error.message)
  const owed = due.data.reduce((n, i) => n + i.balance_paise, 0), company = team.data?.companies as unknown as { name: string } | undefined
  return (
    <>
      <AccountTitle>Account</AccountTitle>
      <div className="max-w-2xl space-y-4">
        <div className="flex items-center gap-3.5 py-1"><Avatar name={me.name ?? me.email} className="size-14 text-lg" /><div className="min-w-0 flex-1"><p className="truncate text-lg font-semibold">{me.name ?? me.email}</p><p className="truncate text-body">{company ? `${team.data!.is_owner ? 'Owner, ' : ''}${company.name}` : me.name ? me.email : ''}</p></div><Link href="/account/profile/" className={btnQuiet}>Edit<span className="sr-only"> profile</span></Link></div>
        <List><ListLink href="/account/bookings/" icon="ticket" title="My bookings" text="Entry codes, receipts and cancellations" /><ListLink href="/account/membership/" icon="building-2" title="Membership and team" text="Your contract, room hours and people" /><ListLink href="/account/invoices/" icon="receipt-indian-rupee" title="Invoices" text="Pay and download" end={owed > 0 && <Chip tone="amber">{money(owed)} due</Chip>} /><ListLink href="/account/quotes/" icon="file-text" title="Quotes and tours" text="Answer quotes and see your tour times" /></List>
        <List><ListLink href="/account/visitors/" icon="user-plus" title="Visitors" text="Tell reception who is coming to see you" /><ListLink href="/account/support/" icon="life-buoy" title="Support" text="Report a problem or ask our team" /></List>
        <List><ListLink href="/account/profile/" icon="user-round" title="Profile" text="Your name, phone and invoice details" /><ListLink href="/" icon="globe" title="Worksmith website" />
          <li className="sm:hidden"><form action={signOut}><button className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left font-semibold focus-visible:-outline-offset-3"><Icon name="log-out" className="size-5.5 text-body" />Sign out</button></form></li></List>
      </div>
    </>
  )
}
