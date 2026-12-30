import { answerEvent } from '@/app/community-actions'
import { ActionForm } from '@/components/app/form'
import { AccountTitle, Badge, btn, btnQuiet, Card, Chip, Empty, Field, H2, input } from '@/components/app/kit'
import { Icon } from '@/components/icon'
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
      <AccountTitle>Community</AccountTitle>
      <div className="grid items-start gap-x-6 lg:grid-cols-[1.25fr_1fr]">
        <section className="min-w-0"><H2 className="mt-1">Events</H2>
          {events.length ? <div className="space-y-4">{events.map(e => {
            const left = e.seats === null ? null : e.seats - e.taken, most = Math.min(5, left === null ? 5 : left + e.mine), open = !e.cancelled && new Date(e.starts_at) > now
            return (
              <Card key={e.id} title={e.title} action={e.cancelled ? <Badge value="cancelled" /> : e.mine > 0 ? <Badge value="going" /> : left !== null && open && <Chip tone={left > 0 ? 'amber' : 'grey'}>{left > 0 ? `${left} of ${e.seats} seats left` : 'Full'}</Chip>}>
                <p className="flex items-start gap-2 font-medium"><Icon name="calendar-days" className="mt-0.5 size-4.5 text-body" />{eventTime(e)}</p><p className="mt-1 flex items-start gap-2 text-body"><Icon name="map-pin" className="mt-0.5 size-4.5" />{e.place}{e.audience === 'members' && ', members only'}{e.mine > 0 && left !== null && open && `, ${left > 0 ? `${left} of ${e.seats} seats left` : 'Full'}`}</p><p className="mt-3 whitespace-pre-line">{e.description}</p>
                {e.cancelled && <p className="mt-3 font-medium text-brand-dark">This event was cancelled. We are sorry for the change.</p>}
                {open && most > 0 && <ActionForm action={answerEvent} className="mt-4"><input type="hidden" name="id" value={e.id} /><div className="flex flex-wrap items-end gap-3"><Field label="Seats"><select key={`${e.mine}/${most}`} name="seats" defaultValue={e.mine || 1} className={`${input} w-20!`}>{Array.from({ length: most }, (_, i) => <option key={i}>{i + 1}</option>)}</select></Field><button name="answer" value="join" className={`${btn} max-sm:flex-1`}>{e.mine ? 'Change seats' : 'Join'}</button>{e.mine > 0 && <button name="answer" value="leave" className={btnQuiet}>I can’t come</button>}</div></ActionForm>}
              </Card>) })}</div> : <Empty>No events planned right now.</Empty>}</section>
        <section className="min-w-0"><H2 className="mt-7 lg:mt-1">Announcements</H2>
          {news.length ? <div className="space-y-4">{news.map(n => <Card key={n.id} title={<span className="flex items-start gap-2.5"><Icon name="megaphone" className="size-5 text-brand" />{n.title}</span>}><p className="whitespace-pre-line text-body">{n.body}</p><p className="mt-3 text-sm text-body">{fmtDate(n.show_from)}</p></Card>)}</div> : <Empty>No announcements.</Empty>}</section>
      </div>
    </>
  )
}
