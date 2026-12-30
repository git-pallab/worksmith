import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ActionForm } from '@/components/app/form'
import { Badge, btn, btnQuiet, Card, Field, input, PageTitle, Rows, textLink } from '@/components/app/kit'
import { TourForm } from '@/components/app/tour-form'
import { Icon } from '@/components/icon'
import { requireStaff } from '@/lib/auth'
import { fmtBoth, fmtDate, isoDay, money, words } from '@/lib/format'
import { quoteTotal } from '@/lib/quote'
import { leadStatuses } from '@/lib/staff'
import { userClient } from '@/lib/supabase/server'
import { sendQuote, updateLead } from '../../../actions'

export default async function Lead({ params }: PageProps<'/staff/leads/[id]'>) {
  const me = await requireStaff()
  const { id } = await params, db = await userClient()
  const { data: l } = await db.from('leads').select('*, space_types(name, price_paise, unit), tours(*), quotes(*, memberships(id, ref, status), invoices(id, number, replaced_by)), lead_events(*, profiles(full_name))').eq('id', id).maybeSingle()
  if (!l) notFound()
  const { data: others } = await db.from('leads').select('id, kind, created_at').eq('email', l.email).neq('id', id).order('created_at', { ascending: false }).limit(10)
  const tour = Array.isArray(l.tours) ? l.tours[0] : l.tours
  /** What follows an accepted quote: a membership for monthly ones, otherwise an invoice. */
  const next = (q: { id: string; status: string; period: string; memberships: { id: string; ref: string; status: string }[]; invoices: { id: string; number: string; replaced_by: string | null }[] }) => {
    const m = q.memberships.find(x => x.status !== 'cancelled'), i = q.invoices.find(x => !x.replaced_by), link = `mt-2 inline-block ${textLink}`
    if (m) return <Link href={`/staff/memberships/${m.id}/`} className={link}>Membership {m.ref}</Link>
    if (i) return <Link href={`/staff/invoices/${i.id}/`} className={link}>Invoice {i.number}</Link>
    if (q.status !== 'accepted') return null
    if (q.period !== 'month') return <Link href={`/staff/invoices/new/?quote=${q.id}`} className={link}>Create the invoice</Link>
    return me.role === 'admin' ? <Link href={`/staff/memberships/new/?quote=${q.id}`} className={link}>Create the membership</Link> : <p className="mt-2 text-sm text-body">An Admin can now create the membership.</p>
  }
  const events = (l.lead_events as { id: number; event: string; detail: { from?: string; to?: string }; created_at: string; profiles: { full_name: string } | null }[]).sort((a, b) => b.id - a.id)
  return (
    <>
      <PageTitle path={[['Leads and tours', '/staff/leads/']]} sub={[l.company, `${words(l.kind)} request, ${fmtBoth(l.created_at)}`].filter(Boolean).join(', ')} action={<><Badge value={l.status} />{l.phone && <a href={`tel:${l.phone}`} className={btnQuiet}><Icon name="phone" className="size-4.5" />Call</a>}<a href={`mailto:${l.email}`} className={btnQuiet}><Icon name="mail" className="size-4.5" />Email</a></>}>{l.name}</PageTitle>
      <div className="grid items-start gap-5 xl:grid-cols-[1.4fr_1fr]"><div className="min-w-0 space-y-5">
        <Card title={`${words(l.kind)} request`}><Rows items={[['Phone', l.phone && <a href={`tel:${l.phone}`} className={textLink}>{l.phone}</a>], ['Email', <a key="e" href={`mailto:${l.email}`} className={textLink}>{l.email}</a>], ['Company', l.company], ['Space', l.space_types?.name], ['People', l.team_size], ['Start date', l.start_date && fmtDate(l.start_date)], ['How long', l.term], ['WhatsApp', l.whatsapp_ok ? 'May be contacted' : null], ['Subject', l.subject], ['Message', l.message && <span className="whitespace-pre-line">{l.message}</span>], ['Received', fmtBoth(l.created_at)], ['From page', l.source_page]]} />
          {!!others?.length && <p className="mt-4 text-[0.95rem]">Also asked: {others.map(o => <Link key={o.id} href={`/staff/leads/${o.id}/`} className={`mr-3 ${textLink}`}>{words(o.kind)}, {fmtDate(o.created_at)}</Link>)}</p>}</Card>
        <Card title="Quotes">{l.quotes.map((q: { id: string; ref: string; status: string; description: string; quantity: number; unit_price_paise: number; gst_percent: number; period: string; valid_until: string; memberships: { id: string; ref: string; status: string }[]; invoices: { id: string; number: string; replaced_by: string | null }[] }) => <div key={q.id} className="mb-4 border-b border-line pb-4"><p className="flex justify-between font-semibold">{q.ref}<Badge value={q.status} /></p><p className="whitespace-pre-line">{q.description}</p><p className="text-sm text-body">{money(quoteTotal(q).total)} with GST{q.period !== 'one_time' && ` per ${q.period}`}, valid until {fmtDate(q.valid_until)}</p>{next(q)}</div>)}
          <ActionForm action={sendQuote} className="grid gap-3 sm:grid-cols-2"><input type="hidden" name="id" value={id} /><Field label="What it covers" className="sm:col-span-2"><textarea name="description" rows={3} maxLength={2000} defaultValue={l.space_types ? `${l.space_types.name}${l.team_size ? ` for ${l.team_size} ${l.team_size === 1 ? 'person' : 'people'}` : ''}` : ''} className={input} /></Field><Field label="Price each, before GST (₹)"><input name="price" inputMode="decimal" defaultValue={l.space_types?.unit === 'month' ? l.space_types.price_paise / 100 : ''} className={input} /></Field><Field label="Quantity"><input name="quantity" type="number" min={1} max={1000} defaultValue={1} className={input} /></Field><Field label="Charged"><select name="period" className={input} defaultValue="month"><option value="month">Per month</option><option value="week">Per week</option><option value="day">Per day</option><option value="one_time">One time</option></select></Field><Field label="Valid until"><input name="valid_until" type="date" min={isoDay()} defaultValue={isoDay(new Date(Date.now() + 14 * 864e5))} className={input} /></Field><button className={`${btn} sm:col-span-2`}>Send quote</button></ActionForm></Card>
        </div><div className="min-w-0 space-y-5">
        <Card title="Follow up"><ActionForm action={updateLead} className="grid gap-3"><input type="hidden" name="id" value={id} /><Field label="Status"><select key={l.status} name="status" defaultValue={l.status} className={input}>{leadStatuses.map(s => <option key={s} value={s}>{words(s)}</option>)}</select></Field><Field label="Private notes (only staff see these)"><textarea name="notes" rows={4} maxLength={4000} defaultValue={l.staff_notes ?? ''} className={input} /></Field><button className={btn}>Save</button></ActionForm></Card>
        {tour && <Card title="Tour" action={<Badge value={tour.status} />}><p className="mb-4 text-body">Asked for {fmtDate(tour.preferred_date)}, {tour.preferred_window}.{tour.scheduled_at && ` Scheduled for ${fmtBoth(tour.scheduled_at)}.`}</p><TourForm tour={tour} /></Card>}
        <Card title="History"><ul className="space-y-3 text-[0.95rem]">{events.map(e => <li key={e.id}><span className="block font-semibold">{e.event === 'created' ? 'Request received' : `${words(e.detail.from!)} → ${words(e.detail.to!)}`}</span><span className="text-sm text-body">{fmtBoth(e.created_at)}{e.profiles && `, ${e.profiles.full_name}`}</span></li>)}</ul></Card>
      </div></div>
    </>
  )
}
