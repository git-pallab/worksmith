import { AccountTitle, Note } from '@/components/app/kit'
import { Qr } from '@/components/app/qr'
import { requireMe } from '@/lib/auth'
import { getRoomHours } from '@/lib/billing'
import { fmtDate, fmtTime, isoDay } from '@/lib/format'
import { userClient } from '@/lib/supabase/server'

export default async function Pass() {
  const me = await requireMe('/account/pass/'), db = await userClient(), today = isoDay(), email = me.email.toLowerCase()
  const [hours, team, inToday] = await Promise.all([getRoomHours(), db.from('company_members').select('companies(name, memberships(status, start_date, end_date))').eq('email', email).maybeSingle(), db.from('check_ins').select('at').eq('email', email).eq('day', today).limit(1)])
  const company = team.data?.companies as unknown as { name: string; memberships: { status: string; start_date: string; end_date: string }[] } | undefined
  const now = company?.memberships?.find(m => m.status === 'active' && m.start_date <= today && m.end_date >= today), member = !!now || hours.length > 0, at = inToday.data?.[0]?.at
  return (
    <>
      <AccountTitle>My pass</AccountTitle>
      <div className="mx-auto max-w-md space-y-4 sm:mx-0">
        <section className="rounded-2xl bg-brand p-3.5 text-white"><div className="flex items-start justify-between gap-3 px-1.5 pt-1 pb-3.5"><p className="min-w-0"><strong className="block truncate text-xl font-bold">{me.name ?? me.email}</strong><span className="block truncate">{company?.name ?? (me.name && me.email)}</span></p>{member && <span className="shrink-0 rounded-md bg-white px-2.5 py-1 text-sm font-bold text-brand-dark">Member</span>}</div>
          <div className="grid justify-items-center rounded-xl bg-white px-4 py-5 text-center text-ink"><Qr path={`/staff/pass/${me.id}/`} label="Your check-in code" /><strong className="mt-3">Scan at reception</strong>{now && <span className="text-sm text-body">Membership until {fmtDate(now.end_date)}</span>}</div></section>
        {at && <Note tone="green" icon="circle-check">Checked in at {fmtTime(at)} today</Note>}
        <p className="text-body">Show this code when you arrive and our team checks you in. Only Worksmith staff can open it.</p>
      </div>
    </>
  )
}
