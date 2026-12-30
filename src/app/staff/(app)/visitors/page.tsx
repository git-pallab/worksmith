import { ActionForm } from '@/components/app/form'
import { btnDark, btnQuiet, Card, Empty, Field, input, PageTitle, Who } from '@/components/app/kit'
import { VisitorRows } from '@/components/app/visitor-list'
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
      <PageTitle sub={now ? 'Today' : fmtDate(day)} action={<form className="flex items-end gap-2"><input name="day" type="date" aria-label="Day" defaultValue={day} key={day} className={input} /><button className={btnQuiet}>Show</button></form>}>Visitors</PageTitle>
      <div className="grid items-start gap-6 xl:grid-cols-[1.75fr_1fr]">
        <div className="min-w-0 space-y-5">
          {now && <Card flush title={`Inside now (${inside.length})`}><VisitorRows rows={inside} today empty="No visitors inside." /></Card>}
          {day >= today && <Card flush title={`Expected (${expected.length})`}><VisitorRows rows={expected} today={now} empty="Nobody else is expected." /></Card>}
          {(rest.length > 0 || day < today) && <Card flush title={day < today ? 'Visits' : 'Left and cancelled'}><VisitorRows rows={rest} today={now} empty="No visits on this day." /></Card>}
        </div>
        <div className="min-w-0 space-y-5">
          {now && <Card title="Visitor without an invitation"><ActionForm key={rows.length} action={logVisitor} className="grid gap-3"><Field label="Visitor’s name"><input name="name" maxLength={120} className={input} /></Field><Field label="Who are they meeting?"><input name="host" maxLength={200} className={input} /></Field><Field label="Phone (optional)"><input name="phone" type="tel" maxLength={30} className={input} /></Field><Field label="Purpose (optional)"><input name="purpose" maxLength={200} className={input} /></Field><button className={btnDark}>Log arrival</button></ActionForm></Card>}
          <Card flush title={`Members checked in (${members.data!.length})`}>{members.data!.length ? <ul className="divide-y divide-line border-t border-line">{(members.data as unknown as { email: string; at: string; companies: { name: string } }[]).map(m => <li key={m.email} className="flex items-center justify-between gap-3 px-5 py-2.5"><Who name={m.email} sub={m.companies.name} /><span className="shrink-0 text-sm text-body">{fmtTime(m.at)}</span></li>)}</ul> : <Empty bare>Nobody yet.</Empty>}</Card>
        </div>
      </div>
    </>
  )
}
