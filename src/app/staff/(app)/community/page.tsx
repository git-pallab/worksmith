import { AnnouncementForm, EventForm, type EventRow } from '@/components/app/community-forms'
import { ActionForm } from '@/components/app/form'
import { Badge, btnDanger, Card, Chip, Empty, H2, ListLink, PageTitle } from '@/components/app/kit'
import { requireStaff } from '@/lib/auth'
import { eventTime, getAnnouncements } from '@/lib/desk'
import { fmtDate, isoDay } from '@/lib/format'
import { userClient } from '@/lib/supabase/server'
import { deleteAnnouncement } from '../../desk-actions'

export default async function Community() {
  await requireStaff()
  const [news, { data, error }] = await Promise.all([getAnnouncements(100), (await userClient()).from('events').select('id, title, description, place, starts_at, ends_at, seats, audience, cancelled_at, event_guests(seats)').order('starts_at', { ascending: false }).limit(100)])
  if (error) throw new Error(error.message)
  const events = data as EventRow[], today = isoDay(), now = new Date(), coming = events.filter(e => new Date(e.ends_at) > now).reverse(), past = events.filter(e => !coming.includes(e))
  const list = (rows: EventRow[]) => <Card flush><ul className="divide-y divide-line">{rows.map(e => <ListLink key={e.id} href={`/staff/community/${e.id}/`} icon="calendar-days" title={e.title} text={<>{eventTime(e)}{e.audience === 'members' && ', members only'}</>} end={e.cancelled_at ? <Badge value="cancelled" /> : <Chip>{e.event_guests.reduce((n, g) => n + g.seats, 0)}{e.seats !== null && ` of ${e.seats}`} coming</Chip>} />)}</ul></Card>
  return (
    <>
      <PageTitle sub="Events and announcements that customers see in their account.">Community</PageTitle>
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <section className="min-w-0 space-y-4"><H2 className="">Events</H2>{coming.length ? list(coming) : <Empty>No events planned.</Empty>}
          <Card title="New event"><EventForm key={events.length} /></Card>{past.length > 0 && <details><summary className="min-h-11 cursor-pointer py-2 font-semibold">Past events ({past.length})</summary>{list(past)}</details>}</section>
        <section className="min-w-0 space-y-4"><H2 className="">Announcements</H2>
          {news.length ? <Card flush><ul className="divide-y divide-line">{news.map(a => <li key={a.id} className="px-5 py-4"><div className="flex items-start justify-between gap-3"><strong className="font-semibold">{a.title}</strong><Badge value={a.show_from > today ? 'scheduled' : a.show_until && a.show_until < today ? 'ended' : 'showing'} /></div><p className="my-1.5 whitespace-pre-line">{a.body}</p><p className="text-sm text-body">{fmtDate(a.show_from)}{a.show_until && ` to ${fmtDate(a.show_until)}`}{a.audience === 'members' && ', members only'}</p>
            <details className="mt-1"><summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold">Edit or delete</summary><AnnouncementForm value={a} /><ActionForm action={deleteAnnouncement} confirm={`Delete “${a.title}”?`} className="mt-3 grid"><input type="hidden" name="id" value={a.id} /><button className={btnDanger}>Delete</button></ActionForm></details></li>)}</ul></Card> : <Empty>No announcements yet.</Empty>}
          <Card title="New announcement"><AnnouncementForm key={news.length} /></Card></section>
      </div>
    </>
  )
}
