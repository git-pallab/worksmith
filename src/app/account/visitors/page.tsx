import { cancelVisitor, inviteVisitor } from '@/app/community-actions'
import { ActionForm } from '@/components/app/form'
import { Badge, btn, btnQuiet, Card, Empty, Field, input, PageTitle } from '@/components/app/kit'
import { requireMe } from '@/lib/auth'
import { type Visitor, visitorFields, visitorState, visitTime } from '@/lib/desk'
import { fmtDate, fmtTime, isoDay, parseRange } from '@/lib/format'
import { userClient } from '@/lib/supabase/server'

export default async function Visitors() {
  const me = await requireMe('/account/visitors/'), db = await userClient(), today = isoDay()
  const [visits, next] = await Promise.all([
    db.from('visitors').select(visitorFields).eq('host_id', me.id).order('expected_on', { ascending: false }).order('created_at', { ascending: false }).limit(100),
    db.from('bookings').select('during').eq('user_id', me.id).eq('status', 'confirmed').overlaps('during', `[${new Date().toISOString()},)`).order('during').limit(1),
  ])
  const failed = visits.error ?? next.error
  if (failed) throw new Error(failed.message)
  const rows = visits.data as Visitor[], coming = rows.filter(v => ['expected', 'inside'].includes(visitorState(v))).reverse(), past = rows.filter(v => !coming.includes(v))
  const start = next.data![0] ? isoDay(parseRange(next.data![0].during).start) : today
  const list = (items: Visitor[]) => <ul className="space-y-3">{items.map(v => { const state = visitorState(v); return (
    <li key={v.id} className="flex flex-wrap items-center justify-between gap-3 border border-black/10 bg-white p-4"><span><span className="block font-semibold">{v.name}</span><span className="text-sm text-body">{fmtDate(v.expected_on)}{v.arrived_at ? `, arrived ${fmtTime(v.arrived_at)}` : v.expected_at && `, ${visitTime(v)}`}{v.purpose && ` · ${v.purpose}`}</span></span>
      <span className="flex items-center gap-3"><Badge value={state} />{state === 'expected' && <ActionForm action={cancelVisitor} confirm={`Cancel the visit of ${v.name}?`}><input type="hidden" name="id" value={v.id} /><button className={btnQuiet}>Cancel</button></ActionForm>}</span></li>) })}</ul>
  return (
    <>
      <PageTitle>Visitors</PageTitle>
      <Card title="Invite a visitor"><p className="mb-4 text-sm text-body">Reception will know who is coming and who they are meeting. You can invite people for days when you have a booking or an active membership.</p>
        <ActionForm key={rows.length} action={inviteVisitor} className="grid gap-4 sm:grid-cols-2"><Field label="Visitor’s name"><input name="name" maxLength={120} className={input} /></Field><Field label="Phone (optional)"><input name="phone" type="tel" maxLength={30} className={input} /></Field><Field label="Date"><input name="day" type="date" min={today} defaultValue={start > today ? start : today} className={input} /></Field><Field label="Time (optional)"><input name="time" type="time" className={input} /></Field><Field label="Purpose (optional)" className="sm:col-span-2"><input name="purpose" maxLength={200} className={input} /></Field><button className={`${btn} sm:col-span-2`}>Invite</button></ActionForm></Card>
      <h2 className="mt-8 mb-3 text-lg">Coming</h2>{coming.length ? list(coming) : <Empty>No visitors expected.</Empty>}
      {past.length > 0 && <><h2 className="mt-8 mb-3 text-lg">Past and cancelled</h2>{list(past)}</>}
    </>
  )
}
