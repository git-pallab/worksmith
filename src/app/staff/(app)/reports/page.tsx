import Link from 'next/link'
import { Suspense } from 'react'
import { Bar, btnQuiet, Card, Note, PageTitle, Rows, textLink } from '@/components/app/kit'
import { LinkHint } from '@/components/app/link-hint'
import { Loading, ReportBones } from '@/components/app/skeleton'
import { Icon } from '@/components/icon'
import { requireAdmin } from '@/lib/auth'
import { isoDay, money } from '@/lib/format'
import { dayText, plusDays, shortHour } from '@/lib/hours'
import { userClient } from '@/lib/supabase/server'

type Cell = { day: number; hour?: number; booked: number; of: number }
type Report = {
  from: string; to: string; previous_from: string; previous_to: string; previous: number; income: { month: string; net: number }[]; sources: { name: string; net: number }[]; hours: [number, number]
  rooms: Cell[]; desks: Cell[]; leads: { asked: number; toured: number; quoted: number; won: number }; no_shows: number; cancelled: number; unpaid: number; late: number; deposits: number; ending: number
}
const short = (paise: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', notation: 'compact', maximumFractionDigits: 1 }).format(paise / 100)
const whole = (paise: number) => money(Math.round(paise / 100) * 100)
const percent = (c?: Cell) => (c?.of ? Math.round((c.booked / c.of) * 100) : 0)
// One colour, light to dark.
const shade = (v: number) => (v > 80 ? 'bg-[#a80100] text-white' : v > 60 ? 'bg-[#c93330] text-white' : v > 40 ? 'bg-[#f0a19f]' : v > 20 ? 'bg-[#f8cfcd]' : v > 0 ? 'bg-[#fbebea]' : 'bg-mist text-body')
const weekdays = [[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [0, 'Sun']] as const

export default async function Reports({ searchParams }: PageProps<'/staff/reports'>) {
  await requireAdmin()
  const { month: asked } = await searchParams, today = isoDay(), current = today.slice(0, 7), month = typeof asked === 'string' && /^20\d\d-(0[1-9]|1[0-2])$/.test(asked) && asked <= current ? asked : current
  const step = (n: number) => { const d = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5) - 1 + n, 1)); return d.toISOString().slice(0, 7) }
  const partly = month === current && plusDays(today, 1).slice(0, 7) === current, name = (m: string, o: Intl.DateTimeFormatOptions = { month: 'long' }) => dayText(m + '-01', o)
  const square = `${btnQuiet} relative w-11 px-0!`
  return (
    <>
      <PageTitle here="Reports" sub={partly ? `1 to ${dayText(today, { day: 'numeric', month: 'long' })}, compared with the same days in ${name(step(-1))}` : `The whole month, compared with ${name(step(-1))}`} action={<><Link href={`/staff/reports/?month=${step(-1)}`} aria-label="Previous month" className={square}><Icon name="chevron-left" /><LinkHint /></Link>{month < current && <Link href={`/staff/reports/?month=${step(1)}`} aria-label="Next month" className={square}><Icon name="chevron-right" /><LinkHint /></Link>}<a href={`/staff/invoices/export/?month=${month}`} download className={btnQuiet}><Icon name="download" className="size-4.5" />Export for the accountant</a></>}>{name(month, { month: 'long', year: 'numeric' })}</PageTitle>
      <Suspense key={month} fallback={<Loading><ReportBones /></Loading>}><Figures month={month} partly={partly} /></Suspense>
    </>
  )
}

async function Figures({ month, partly }: { month: string; partly: boolean }) {
  const { data, error } = await (await userClient()).rpc('report', { p_month: `${month}-01` })
  if (error) throw new Error(error.message)
  const r = data as Report, net = r.income.at(-1)!.net, top = Math.max(1, ...r.income.map(i => i.net)), most = Math.max(1, ...r.sources.map(s => s.net))
  const name = (d: string, o: Intl.DateTimeFormatOptions = { month: 'long' }) => dayText(d, o)
  const change = r.previous > 0 ? Math.round(((net - r.previous) / r.previous) * 100) : null, best = net > 0 && r.income.slice(0, -1).every(i => i.net < net)
  const hours = Array.from({ length: r.hours[1] - r.hours[0] }, (_, i) => r.hours[0] + i), days = weekdays.filter(([d]) => r.desks.some(c => c.day === d) || r.rooms.some(c => c.day === d))
  const share = (n: number) => (r.leads.asked ? (n / r.leads.asked) * 100 : 0)
  const cell = (d: number, h: number) => r.rooms.find(c => c.day === d && c.hour === h), busiest = [...r.rooms].sort((a, b) => percent(b) - percent(a))[0]
  return (
    <>
      <div className="grid items-start gap-5 xl:grid-cols-[1.6fr_1fr]">
        <div className="min-w-0 space-y-5">
          <Card>
            <h2 className="text-[1.0625rem]">Income</h2>
            <p className="mt-2 flex flex-wrap items-baseline gap-x-4 gap-y-1"><strong className="text-4xl font-bold tracking-[-0.02em]">{whole(net)}</strong>{change !== null && <span className={`inline-flex items-center gap-1.5 font-semibold ${change < 0 ? 'text-warn' : 'text-good'}`}>{change !== 0 && <Icon name={change < 0 ? 'trending-down' : 'trending-up'} />}{change === 0 ? 'Same as' : `${Math.abs(change)}% ${change < 0 ? 'less' : 'more'} than`} {name(r.previous_from)}</span>}</p>
            <p className="mt-1.5 text-body">All invoices before GST, less credit notes.{best && ' The best of these six months.'}</p>
            <ol aria-label="Income by month" className="mt-5 grid grid-cols-6 items-end gap-2 sm:gap-3.5">{r.income.map((m, i) => { const on = i === 5; return <li key={m.month} title={`${name(m.month, { month: 'long', year: 'numeric' })}: ${whole(m.net)}`} className="text-center"><Link href={`/staff/reports/?month=${m.month.slice(0, 7)}`} className="group block rounded-md"><span className="block text-[0.8125rem] font-semibold tabular-nums sm:text-[0.95rem]">{short(m.net)}</span><span aria-hidden="true" className={`mt-1.5 block rounded-t-md ${on ? 'bg-brand' : 'bg-[#d6d1c8] group-hover:bg-[#bdb7ab]'}`} style={{ height: `${Math.max(m.net > 0 ? 4 : 2, (m.net / top) * 180)}px` }} /><span className={`mt-1.5 block text-sm sm:text-[0.95rem] ${on ? 'font-semibold' : 'text-body'}`}>{name(m.month, { month: 'short' })}</span></Link></li> })}</ol>
          </Card>
          <Card title="How full the rooms and desks were">
            <div tabIndex={0} role="group" aria-label="Table, scrolls sideways" className="relative overflow-x-auto"><table className="w-full min-w-[38rem] table-fixed border-separate border-spacing-1 text-center text-sm"><caption className="sr-only">Share of room hours booked by weekday and hour, and of flexible desks by weekday</caption>
              <thead><tr><th scope="col" className="w-11"><span className="sr-only">Day</span></th>{hours.map(h => <th key={h} scope="col" className="pb-1 font-semibold text-body">{shortHour(h)}</th>)}<th scope="col" className="w-24 border-l-8 border-white pb-1 font-semibold">Desks</th></tr></thead>
              <tbody>{days.map(([d, label]) => { const desk = r.desks.find(c => c.day === d); return <tr key={d}><th scope="row" className="text-left font-semibold">{label}</th>{hours.map(h => { const c = cell(d, h), v = percent(c); return <td key={h} title={`${label} ${shortHour(h)}: ${c?.booked ?? 0} of ${c?.of ?? 0} room hours booked`} className={`h-11 rounded-md font-semibold ${shade(v)}`}>{v}%</td> })}<td title={`${label}: ${desk?.booked ?? 0} of ${desk?.of ?? 0} desk days booked`} className={`h-11 rounded-md border-l-8 border-white bg-clip-padding font-semibold ${shade(percent(desk))}`}>{percent(desk)}%</td></tr> })}</tbody></table></div>
            <p className="mt-3 text-[0.95rem] text-body">{!days.length ? 'There were no open days yet.' : <>Rooms booked by the hour, and flexible desks for the whole day, on open days{partly && ' so far'}.{busiest && percent(busiest) > 0 && <> The busiest time for rooms is <strong className="text-ink">{weekdays.find(([d]) => d === busiest.day)![1]} at {shortHour(busiest.hour!)}</strong>.</>}</>}</p>
          </Card>
        </div>
        <div className="min-w-0 space-y-5">
          <Card title="Where it came from">{r.sources.length ? <ul className="space-y-4">{r.sources.map(s => <li key={s.name}><p className="mb-1.5 flex justify-between gap-4"><span>{s.name}</span><strong className="font-semibold tabular-nums">{whole(s.net)}</strong></p><Bar left={Math.max(0, s.net)} of={most} label={`${s.name}: ${whole(s.net)}`} /></li>)}</ul> : <p className="text-body">No invoices in this month.</p>}</Card>
          <Card title="From enquiry to customer">{r.leads.asked ? <><ol className="space-y-2">{([['Enquiries', r.leads.asked], ['Tours', r.leads.toured], ['Quotes', r.leads.quoted], ['Won', r.leads.won]] as [string, number][]).map(([l, n], i) => <li key={l} className="grid grid-cols-[5.5rem_1fr] items-center gap-2.5"><span>{l}</span><span style={{ width: `${Math.max(12, share(n))}%` }} className={`rounded-md px-3 py-1.5 font-semibold tabular-nums ${i === 3 ? 'bg-brand text-white' : 'bg-[#ebe7e0]'}`}>{n}</span></li>)}</ol><p className="mt-3 text-sm text-body">People who first wrote in this month, and how far they have come since.</p></> : <Note tone="grey" icon="info">Nobody sent an enquiry in this month.</Note>}</Card>
          <Card title="Bookings that did not happen"><Rows items={[['Cancelled', r.cancelled], ['No-shows', r.no_shows]]} /></Card>
          <Card title="Worth watching today" action={<Link href="/staff/invoices/" className={`${textLink} text-sm`}>Open invoices</Link>}><Rows items={[['Unpaid invoices', money(r.unpaid)], ['More than 30 days late', money(r.late)], ['Memberships ending in 60 days', r.ending], ['Deposits in running contracts', money(r.deposits)]]} /></Card>
        </div>
      </div>
    </>
  )
}
