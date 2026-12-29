import { answerEvent } from '@/app/community-actions'
import { ActionForm } from '@/components/app/form'
import { Badge, btn, btnQuiet, Card, Empty, Field, input, PageTitle } from '@/components/app/kit'
import { requireMe } from '@/lib/auth'
import { type ComingEvent, eventTime, getAnnouncements } from '@/lib/desk'
import { fmtDate } from '@/lib/format'
import { userClient } from '@/lib/supabase/server'

export default async function Community() {
  await requireMe('/account/community/')
  const [news, { data, error }] = await Promise.all([getAnnouncements(), (await userClient()).rpc('coming_events')])
  if (error) throw new Error(error.message)
  const events = data as ComingEvent[], now = new Date()
  return (
    <>
      <PageTitle>Community</PageTitle>
      <h2 className="mb-3 text-lg">Events</h2>
      {events.length ? <div className="space-y-4">{events.map(e => {
        const left = e.seats === null ? null : e.seats - e.taken, most = Math.min(5, left === null ? 5 : left + e.mine), open = !e.cancelled && new Date(e.starts_at) > now
        return (
          <Card key={e.id} title={<span className="flex items-start justify-between gap-3">{e.title}{e.cancelled ? <Badge value="cancelled" /> : e.mine > 0 && <Badge value="going" />}</span>}>
            <p className="font-medium">{eventTime(e)}</p><p className="text-sm text-body">{e.place}{e.audience === 'members' && ' · Members only'}{left !== null && open && ` · ${left > 0 ? `${left} of ${e.seats} seats left` : 'Full'}`}</p><p className="mt-3 whitespace-pre-line">{e.description}</p>
            {e.cancelled && <p className="mt-3 font-medium text-brand">This event was cancelled. We are sorry for the change.</p>}
            {open && most > 0 && <ActionForm action={answerEvent} className="mt-4"><input type="hidden" name="id" value={e.id} /><div className="flex flex-wrap items-end gap-3"><Field label="Seats"><select key={`${e.mine}/${most}`} name="seats" defaultValue={e.mine || 1} className={`${input} w-24!`}>{Array.from({ length: most }, (_, i) => <option key={i}>{i + 1}</option>)}</select></Field><button name="answer" value="join" className={btn}>{e.mine ? 'Change seats' : 'Join'}</button>{e.mine > 0 && <button name="answer" value="leave" className={btnQuiet}>I can’t come</button>}</div></ActionForm>}
          </Card>) })}</div> : <Empty>No events planned right now.</Empty>}
      <h2 className="mt-8 mb-3 text-lg">Announcements</h2>
      {news.length ? <div className="space-y-4">{news.map(n => <Card key={n.id} title={n.title}><p className="whitespace-pre-line">{n.body}</p><p className="mt-3 text-sm text-body">{fmtDate(n.show_from)}</p></Card>)}</div> : <Empty>No announcements.</Empty>}
    </>
  )
}
