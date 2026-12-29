import { saveAnnouncement, saveEvent } from '@/app/staff/desk-actions'
import type { Announcement } from '@/lib/desk'
import { isoDay } from '@/lib/format'
import { ActionForm } from './form'
import { btn, Field, input } from './kit'

const Audience = ({ value }: { value?: string }) => <select name="audience" defaultValue={value ?? 'everyone'} className={input}><option value="everyone">All customers</option><option value="members">Members only</option></select>
/** The value a date and time field needs, in Indian time. */
const local = (d?: string) => d && `${isoDay(d)}T${new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }).format(new Date(d))}`

export const AnnouncementForm = ({ value: a }: { value?: Announcement }) => (
  <ActionForm action={saveAnnouncement} className="grid gap-3 sm:grid-cols-2">{a && <input type="hidden" name="id" value={a.id} />}
    <Field label="Title" className="sm:col-span-2"><input name="title" maxLength={160} defaultValue={a?.title} className={input} /></Field>
    <Field label="Message" className="sm:col-span-2"><textarea name="body" rows={4} maxLength={4000} defaultValue={a?.body} className={input} /></Field>
    <Field label="Show from"><input name="from" type="date" defaultValue={a?.show_from ?? isoDay()} className={input} /></Field><Field label="Last day (optional)"><input name="until" type="date" defaultValue={a?.show_until ?? ''} className={input} /></Field>
    <Field label="Who sees it" className="sm:col-span-2"><Audience value={a?.audience} /></Field><button className={`${btn} sm:col-span-2`}>{a ? 'Save' : 'Publish'}</button></ActionForm>
)

export type EventRow = { id: string; title: string; description: string; place: string; starts_at: string; ends_at: string; seats: number | null; audience: string; cancelled_at: string | null; event_guests: { seats: number }[] }
export const EventForm = ({ value: e }: { value?: EventRow }) => (
  <ActionForm action={saveEvent} className="grid gap-3 sm:grid-cols-2">{e && <input type="hidden" name="id" value={e.id} />}
    <Field label="Title" className="sm:col-span-2"><input name="title" maxLength={160} defaultValue={e?.title} className={input} /></Field>
    <Field label="Description" className="sm:col-span-2"><textarea name="description" rows={4} maxLength={4000} defaultValue={e?.description} className={input} /></Field>
    <Field label="Starts"><input name="start" type="datetime-local" defaultValue={local(e?.starts_at)} className={input} /></Field><Field label="Ends"><input name="end" type="datetime-local" defaultValue={local(e?.ends_at)} className={input} /></Field>
    <Field label="Place"><input name="place" maxLength={160} defaultValue={e?.place} className={input} /></Field><Field label="Seats (empty for no limit)"><input name="seats" type="number" min={1} max={1000} defaultValue={e?.seats ?? ''} className={input} /></Field>
    <Field label="Who can come" className="sm:col-span-2"><Audience value={e?.audience} /></Field><button className={`${btn} sm:col-span-2`}>{e ? 'Save' : 'Publish'}</button></ActionForm>
)
