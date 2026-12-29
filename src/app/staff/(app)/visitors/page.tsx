import { ActionForm } from '@/components/app/form'
import { btn, btnQuiet, Card, Empty, Field, input, PageTitle } from '@/components/app/kit'
import { VisitorList } from '@/components/app/visitor-list'
import { requireStaff } from '@/lib/auth'
import { type Visitor, visitorFields, visitorState } from '@/lib/desk'
import { fmtDate, fmtTime, isoDay } from '@/lib/format'
import { userClient } from '@/lib/supabase/server'
import { logVisitor } from '../../desk-actions'

export default async function Visitors({ searchParams }: PageProps<'/staff/visitors'>) {
  await requireStaff()
  const { day: asked } = await searchParams, today = isoDay(), day = typeof asked === 'string' && /^\d{4}-\d\d-\d\d$/.test(asked) && !Number.isNaN(Date.parse(asked)) ? asked : today, db = await userClient()
  const [visits, members] = await Promise.all([
    db.from('visitors').select(visitorFields).eq('expected_on', day).order('expected_at', { nullsFirst: false }).order('created_at').limit(500),
    db.from('check_ins').select('email, at, companies(name)').eq('day', day).order('at', { ascending: false }).limit(500),
  ])
  const failed = visits.error ?? members.error
  if (failed) throw new Error(failed.message)
  const rows = visits.data as Visitor[], expected = rows.filter(v => visitorState(v) === 'expected'), inside = rows.filter(v => visitorState(v) === 'inside'), rest = rows.filter(v => !expected.includes(v) && !inside.includes(v)), now = day === today
  return (
    <>
      <PageTitle action={<form className="flex items-end gap-2"><input name="day" type="date" aria-label="Day" defaultValue={day} key={day} className={input} /><button className={btnQuiet}>Show</button></form>}>Visitors, {now ? 'today' : fmtDate(day)}</PageTitle>
      <div className="grid items-start gap-6 xl:grid-cols-[2fr_1fr]">
        <div className="space-y-8">
          {now && <section><h2 className="mb-3 text-lg">Inside now ({inside.length})</h2><VisitorList rows={inside} today empty="No visitors inside." /></section>}
          {day >= today && <section><h2 className="mb-3 text-lg">Expected ({expected.length})</h2><VisitorList rows={expected} today={now} empty="Nobody else is expected." /></section>}
          {(rest.length > 0 || day < today) && <section><h2 className="mb-3 text-lg">{day < today ? 'Visits' : 'Left and cancelled'}</h2><VisitorList rows={rest} today={now} empty="No visits on this day." /></section>}
        </div>
        <div className="space-y-6">
          {now && <Card title="Visitor without an invitation"><ActionForm key={rows.length} action={logVisitor} className="grid gap-3"><Field label="Visitor’s name"><input name="name" maxLength={120} className={input} /></Field><Field label="Who are they meeting?"><input name="host" maxLength={200} className={input} /></Field><Field label="Phone (optional)"><input name="phone" type="tel" maxLength={30} className={input} /></Field><Field label="Purpose (optional)"><input name="purpose" maxLength={200} className={input} /></Field><button className={btn}>Log arrival</button></ActionForm></Card>}
          <section><h2 className="mb-3 text-lg">Members checked in ({members.data!.length})</h2>{members.data!.length ? <ul className="divide-y divide-black/10 border border-black/10 bg-white">{(members.data as unknown as { email: string; at: string; companies: { name: string } }[]).map(m => <li key={m.email} className="flex justify-between gap-3 px-4 py-2.5 text-sm"><span className="min-w-0"><span className="block truncate font-medium">{m.email}</span><span className="text-body">{m.companies.name}</span></span><span className="shrink-0">{fmtTime(m.at)}</span></li>)}</ul> : <Empty>Nobody yet.</Empty>}</section>
        </div>
      </div>
    </>
  )
}
