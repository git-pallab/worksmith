'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { checkIn } from '@/app/staff/actions'
import { BlockForm, UnblockForm } from './block-form'
import { ActionForm } from './form'
import { btn, btnQuiet, Card, Rows } from './kit'
import { QuickBook } from './quick-book'

export type Seat = {
  id: string; name: string; type: string; state: 'free' | 'soon' | 'used' | 'off'; line: string // one line about it, for example "Free until 2 PM"
  who?: string; detail?: string; booking?: string; ready?: boolean; membership?: string; block?: { id: string; reason: string; clash?: { id: string; name: string } }; price: number; bookable: boolean
}
const looks = { free: 'border-[#a9a7a1] bg-white', soon: 'border-[#e5c78f] bg-warn-soft text-warn', used: 'border-transparent bg-[#d9e6f5] text-info', off: 'border-transparent bg-[#e4e2dd] text-[#4b4946]' }
const names = { free: 'Free', soon: 'Free for a while', used: 'In use', off: 'Out of use' }
const number = (s: Seat) => s.name.match(/\d+$/)?.[0] ?? s.name

/** A simple drawing of the floor. It is made from the list of spaces, so it follows every change in Spaces & prices. */
export function FloorPlan({ seats, types, day, live, from, to, editable }: { seats: Seat[]; types: { slug: string; name: string }[]; day: string; live: boolean; from: string; to: string; editable: boolean }) {
  const router = useRouter(), panel = useRef<HTMLDivElement>(null)
  const [id, setId] = useState(''), [map, setMap] = useState<'main' | 'dedicated'>('main'), [blocking, setBlocking] = useState(false)
  useEffect(() => { if (!live) return; const t = setInterval(() => document.hidden || router.refresh(), 60000); return () => clearInterval(t) }, [router, live])
  const seat = seats.find(s => s.id === id), of = (t: string) => seats.filter(s => s.type === t)
  const pick = (s: Seat) => { setId(s.id); setBlocking(false); requestAnimationFrame(() => { panel.current?.scrollIntoView({ block: 'nearest' }); panel.current?.querySelector<HTMLElement>('h2 [tabindex]')?.focus({ preventScroll: true }) }) }
  const say = (s: Seat) => `${s.name}, ${names[s.state].toLowerCase()}${s.who ? `, ${s.who}` : ''}, ${s.line}`

  const desks = (list: Seat[]) => <div className="space-y-6">{Array.from({ length: Math.ceil(list.length / 20) }, (_, i) => list.slice(i * 20, i * 20 + 20)).map((pair, i) => (
    <div key={i} className="space-y-1.5">{[pair.slice(0, 10), pair.slice(10)].map((row, n) => row.length > 0 && <div key={n} className="space-y-1.5">{n === 1 && <div aria-hidden="true" className="h-3 rounded-sm bg-[#e3d6c3]" />}
      <div className="grid grid-cols-10 gap-1 sm:gap-1.5">{row.map(s => <button key={s.id} type="button" onClick={() => pick(s)} aria-pressed={s.id === id} aria-label={say(s)} title={s.who ? `${s.who}, ${s.line}` : s.line} className={`min-h-12 border text-sm font-semibold sm:min-h-16 ${n ? 'rounded-t-sm rounded-b-lg' : 'rounded-t-lg rounded-b-sm'} ${s.id === id ? 'border-brand bg-brand text-white' : `${looks[s.state]} hover:border-ink`}`}>{number(s)}</button>)}</div></div>)}</div>))}</div>
  const rooms = (list: Seat[]) => <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-1">{list.map(s => <button key={s.id} type="button" onClick={() => pick(s)} aria-pressed={s.id === id} className={`min-h-17 rounded-lg border px-3 py-2 text-left text-[0.95rem] leading-snug ${s.id === id ? 'border-brand bg-brand text-white' : `${looks[s.state]} text-ink! hover:border-ink`}`}><strong className="block font-semibold">{s.name}</strong><span className="block text-sm">{s.who ? `${s.who}, ${s.line[0].toLowerCase() + s.line.slice(1)}` : s.line}</span></button>)}</div>
  const has = (t: string) => of(t).length > 0, left = ['podcast-studio', 'md-cabins'].flatMap(of), right = seats.filter(s => !['podcast-studio', 'md-cabins', 'flexible-desks', 'dedicated-desks'].includes(s.type))

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[1fr_20.5rem] print:block">
      <section aria-label="Map" className="min-w-0 rounded-xl border border-line bg-white">
        <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3 border-b border-line px-4 py-3 sm:px-5">
          <ul aria-label="Colours" className="flex flex-wrap gap-x-4 gap-y-1.5 text-[0.95rem]">{(['free', 'used', 'soon', 'off'] as const).map(k => <li key={k} className="flex items-center gap-2"><span aria-hidden="true" className={`size-4.5 rounded-[5px] border ${looks[k]}`} />{names[k]}</li>)}</ul>
          {has('dedicated-desks') && <div role="group" aria-label="Part of the floor" className="flex gap-0.5 rounded-[10px] bg-[#ecebe7] p-[3px] print:hidden">{([['main', 'Open area and rooms'], ['dedicated', 'Dedicated desks']] as const).map(([k, t]) => <button key={k} type="button" aria-pressed={map === k} onClick={() => setMap(k)} className={`min-h-9.5 rounded-[7px] px-3 text-sm font-semibold ${map === k ? 'bg-white shadow-[0_1px_2px_rgb(0_0_0/0.12)]' : 'text-body'}`}>{t}</button>)}</div>}
        </div>
        <div className="p-3 sm:p-5">{map === 'main' ? (
          <div className="grid gap-4 lg:grid-cols-[9.5rem_1fr_11rem]"><div className="max-lg:order-3">{rooms(left)}</div>
            <div className="rounded-lg border border-line bg-mist p-2.5 sm:p-4"><h2 className="mb-3 text-[1.0625rem]">Flexible desks</h2>{has('flexible-desks') ? desks(of('flexible-desks')) : <p className="text-body">No flexible desks in use.</p>}</div>
            <div className="max-lg:order-2">{rooms(right)}</div></div>
        ) : <div className="rounded-lg border border-line bg-mist p-2.5 sm:p-4"><h2 className="mb-3 text-[1.0625rem]">Dedicated desks</h2>{desks(of('dedicated-desks'))}</div>}</div>
        <p className="border-t border-line px-5 py-3 text-sm text-body">A simple drawing, not to scale. It shows the desks and rooms from Spaces & prices.</p>
      </section>
      <div ref={panel} className="min-w-0 scroll-mt-20 scroll-mb-20 space-y-5 print:hidden">
        {seat && <Card title={<span tabIndex={-1} className="outline-none">{seat.name}</span>} action={<button type="button" onClick={() => setId('')} className="min-h-9 rounded-md px-2 text-sm font-semibold hover:bg-mist">Close</button>}>
          <p className="-mt-1 text-body">{seat.line}</p>
          {seat.who && <p className="mt-3 text-[1.0625rem] font-semibold">{seat.who}</p>}{seat.detail && <p className="text-sm text-body">{seat.detail}</p>}
          <div className="mt-4 space-y-2.5">
            {seat.ready && live && <ActionForm action={checkIn}><input type="hidden" name="id" value={seat.booking} /><button className={`${btn} w-full`}>Check in</button></ActionForm>}
            {seat.booking && <Link href={`/staff/bookings/${seat.booking}/`} className={`${btnQuiet} w-full`}>Open or move the booking</Link>}
            {seat.membership && <Link href={`/staff/memberships/${seat.membership}/`} className={`${btnQuiet} w-full`}>Open the membership</Link>}
            {seat.block && <>{seat.block.clash && <p className="rounded-lg bg-warn-soft px-3 py-2.5 text-[0.95rem] text-warn"><strong>{seat.block.clash.name}</strong> has a booking here. <Link href={`/staff/bookings/${seat.block.clash.id}/`} className="font-semibold underline">Move it</Link></p>}<UnblockForm id={seat.block.id} /></>}
            {seat.bookable && !blocking && <QuickBook key={seat.id} type={seat.type} space={seat.id} day={day} total={seat.price} hourly={false} />}
            {!['flexible-desks', 'dedicated-desks', 'md-cabins'].includes(seat.type) && <Link href={`/staff/calendar/?day=${day}`} className={`${btnQuiet} w-full`}>See the hours of the day</Link>}
            {!seat.block && editable && (blocking ? <div className="border-t border-line pt-4"><BlockForm space={seat.id} from={from} to={to} /></div> : <button type="button" onClick={() => setBlocking(true)} className={`${btnQuiet} w-full`}>Mark as out of use</button>)}
          </div>
        </Card>}
        {!seat && <Card title="Choose a desk or room"><p className="text-body">You see who is there, and you can book a free desk or mark one as out of use.</p></Card>}
        <Card title={live ? 'Free now' : 'Free at that time'}><Rows items={types.filter(t => has(t.slug)).map(t => [t.name, `${of(t.slug).filter(s => s.state === 'free' || s.state === 'soon').length} of ${of(t.slug).length}`])} /></Card>
      </div>
    </div>
  )
}
