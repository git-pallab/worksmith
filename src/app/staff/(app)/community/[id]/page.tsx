import Link from 'next/link'
import { notFound } from 'next/navigation'
import { EventForm, type EventRow } from '@/components/app/community-forms'
import { ActionForm } from '@/components/app/form'
import { Badge, btnQuiet, Card, Empty, PageTitle } from '@/components/app/kit'
import { requireStaff } from '@/lib/auth'
import { eventTime } from '@/lib/desk'
import { userClient } from '@/lib/supabase/server'
import { cancelEvent } from '../../../desk-actions'

export default async function EventPage({ params }: PageProps<'/staff/community/[id]'>) {
  await requireStaff()
  const { id } = await params, db = await userClient()
  const { data } = await db.from('events').select('id, title, description, place, starts_at, ends_at, seats, audience, cancelled_at, event_guests(seats)').eq('id', id).maybeSingle()
  if (!data) notFound()
  const { data: guests, error } = await db.rpc('event_guest_list', { p_event: id })
  if (error) throw new Error(error.message)
  const e = data as EventRow, list = guests as { name: string | null; email: string; seats: number }[], open = !e.cancelled_at && new Date(e.ends_at) > new Date()
  return (
    <>
      <PageTitle action={e.cancelled_at && <Badge value="cancelled" />}>{e.title}</PageTitle>
      <p className="mb-5 text-body">{eventTime(e)} · {e.place}</p>
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Card title={`Guests (${list.reduce((n, g) => n + g.seats, 0)}${e.seats === null ? '' : ` of ${e.seats}`})`}>{list.length ? <ul className="divide-y divide-black/10">{list.map(g => <li key={g.email} className="flex justify-between gap-4 py-2.5"><span className="min-w-0"><span className="block font-medium">{g.name ?? g.email}</span>{g.name && <span className="block truncate text-sm text-body">{g.email}</span>}</span><span className="shrink-0">{g.seats} {g.seats === 1 ? 'seat' : 'seats'}</span></li>)}</ul> : <Empty>Nobody has joined yet.</Empty>}</Card>
        {open ? <div className="space-y-5"><Card title="Change the event"><EventForm value={e} /></Card><Card title="Cancel the event"><p className="mb-3 text-sm text-body">Guests see it as cancelled in their account. Please also tell them yourself; the app does not send messages yet.</p><ActionForm action={cancelEvent} confirm="Cancel this event?"><input type="hidden" name="id" value={id} /><button className={btnQuiet}>Cancel event</button></ActionForm></Card></div> : <Card title="About"><p className="whitespace-pre-line">{e.description}</p></Card>}
      </div>
      <Link href="/staff/community/" className="mt-5 inline-block py-2 font-semibold text-brand">Back to community</Link>
    </>
  )
}
