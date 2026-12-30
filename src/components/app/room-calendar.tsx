'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { checkIn } from '@/app/staff/actions'
import type { CalBlock, CalEvent, CalRoom, Draft } from '@/lib/calendar'
import { hh, hoursText, shortHour } from '@/lib/hours'
import { BlockForm, UnblockForm } from './block-form'
import { ChangeForm, hourList, Hours } from './change-form'
import { ActionForm } from './form'
import { btn, btnQuiet, Card, Chip, Field, input, Note } from './kit'
import { QuickBook } from './quick-book'

const looks = { paid: 'bg-good-soft text-good', in: 'bg-info-soft text-info', due: 'bg-warn-soft text-warn', member: 'bg-plum-soft text-plum', held: 'border border-dashed border-body bg-white text-body' }
const stripes = 'bg-[repeating-linear-gradient(135deg,#e4e2dc_0_6px,#f4f3f0_6px_12px)] text-[#4b4946]'
type Slot = { room: string; from: number; to: number }
type Sel = ({ on: 'new' | 'block' } & Slot) | { on: 'booking'; id: string; draft: Draft } | { on: 'blocked'; id: string }

type Props = {
  day: string; rooms: CalRoom[]; events: CalEvent[]; blocks: CalBlock[]; open: number; close: number
  hours: { open: number; close: number }; now: number | null; past: boolean; closed: boolean; gst: { percent: number; included: boolean }; asked?: string
}

/** One day of the rooms booked by the hour. Everything dragging does can also be done in the panel beside it. */
export function RoomCalendar({ day, rooms, events, blocks, open, close, hours, now, past, closed, gst, asked }: Props) {
  const router = useRouter(), panel = useRef<HTMLDivElement>(null), dragged = useRef(false)
  const base = useCallback((e: CalEvent): Draft => ({ space: e.room, day, from: e.from, to: e.to }), [day])
  const first = events.find(e => e.id === asked)
  const [sel, setSel] = useState<Sel | null>(first ? { on: 'booking', id: first.id, draft: base(first) } : null)
  const [ghost, setGhost] = useState<Slot | null>(null), [moved, setMoved] = useState<string | null>(null)
  const size = close - open, left = (h: number) => `${((h - open) / size) * 100}%`, room = (id: string) => rooms.find(r => r.id === id)
  const free = (r: string, h: number) => !events.some(e => e.room === r && h >= e.from && h < e.to) && !blocks.some(b => b.room === r && b.from < h + 1 && b.to > h)
  const bookable = (h: number) => !past && !closed && h >= hours.open && h < hours.close && (now === null || h + 1 > now)

  // Bookings also come in from the website.
  useEffect(() => { const t = setInterval(() => document.hidden || router.refresh(), 60000); return () => clearInterval(t) }, [router])

  const show = (s: Sel | null) => {
    setSel(s); setMoved(null)
    if (s) requestAnimationFrame(() => { panel.current?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); panel.current?.querySelector<HTMLElement>('h2 [tabindex]')?.focus({ preventScroll: true }) })
  }
  const longest = (r: string, from: number, want: number) => { let to = from + 1; while (to < from + want && to < hours.close && free(r, to)) to++; return to }
  const startNew = (r: string, h: number) => show({ on: 'new', room: r, from: h, to: longest(r, h, room(r)?.min ?? 1) })
  const firstFree = () => { for (let h = hours.open; h < hours.close; h++) if (bookable(h)) for (const r of rooms) if (free(r.id, h)) return startNew(r.id, h); if (rooms[0]) startNew(rooms[0].id, hours.open) }

  const drag = (e: React.PointerEvent<HTMLElement>, ev: CalEvent, mode: 'move' | 'end') => {
    if (e.button !== 0 || e.pointerType === 'touch' || !ev.movable) return
    e.stopPropagation()
    const x = e.clientX, y = e.clientY, width = e.currentTarget.closest('[data-room]')!.getBoundingClientRect().width / size
    let to: Slot | null = null
    const move = (m: PointerEvent) => {
      if (!to && Math.hypot(m.clientX - x, m.clientY - y) < 6) return
      const step = Math.round((m.clientX - x) / width), length = ev.to - ev.from
      if (mode === 'end') to = { room: ev.room, from: ev.from, to: Math.max(ev.from + 1, Math.min(hours.close, ev.to + step)) }
      else {
        const over = document.elementsFromPoint(m.clientX, m.clientY).map(n => n.closest<HTMLElement>('[data-room]')?.dataset.room).find(Boolean) ?? to?.room ?? ev.room
        const from = Math.max(hours.open, Math.min(hours.close - length, ev.from + step))
        to = { room: over, from, to: from + length }
      }
      setGhost(to)
    }
    const stop = (save: boolean) => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', cancel); window.removeEventListener('keydown', key)
      setGhost(null)
      if (to) { dragged.current = true; setTimeout(() => { dragged.current = false }) }
      if (save && to) show({ on: 'booking', id: ev.id, draft: { space: to.room, day, from: to.from, to: to.to } })
    }
    const up = () => stop(true), cancel = () => stop(false), key = (k: KeyboardEvent) => { if (k.key === 'Escape') stop(false) }
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', cancel); window.addEventListener('keydown', key)
  }

  const picked = sel?.on === 'booking' ? events.find(e => e.id === sel.id) : undefined, off = sel?.on === 'blocked' ? blocks.find(b => b.id === sel.id) : undefined
  const slot = sel?.on === 'new' || sel?.on === 'block' ? sel : null, d = sel?.on === 'booking' ? sel.draft : null
  // The red block: where a booking would go, or the time chosen for a new one.
  const red: Slot | null = ghost ?? slot ?? (d && picked && d.day === day && (d.space !== picked.room || d.from !== picked.from || d.to !== picked.to) ? { room: d.space!, from: d.from!, to: d.to! } : null)
  const clashes = blocks.flatMap(b => events.filter(e => e.room === b.room && e.from < b.to && e.to > b.from && e.movable).map(e => ({ b, e })))
  const r = slot && room(slot.room), net = slot && r ? r.price * (slot.to - slot.from) : 0

  return (
    <>
      {clashes.map(({ b, e }) => <Note key={b.id + e.id} className="mb-4" action={<button type="button" onClick={() => show({ on: 'booking', id: e.id, draft: base(e) })} className={btnQuiet}>Choose another place</button>}><strong>Clash to fix.</strong> {room(b.room)?.name} is out of use ({b.reason}), but {e.name} booked it for {hoursText(e.from, e.to)}.</Note>)}
      <div className="grid items-start gap-5 xl:grid-cols-[1fr_20.5rem]">
        <section aria-label="Rooms by hour" className="min-w-0 overflow-hidden rounded-xl border border-line bg-white [--name:7.5rem] sm:[--name:10.5rem]">
          <div tabIndex={0} role="group" aria-label="Timetable, scrolls sideways" className="relative overflow-x-auto focus-visible:-outline-offset-3">
            <div className="relative" style={{ minWidth: `calc(var(--name) + ${size * 4}rem)` }}>
              <div aria-hidden="true" className="grid grid-cols-[var(--name)_1fr] text-sm font-semibold text-body"><span className="sticky left-0 z-20 bg-white px-4 py-2.5">Room</span><span className="grid" style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}>{hourList(open, close - 1).map(h => <span key={h} className="py-2.5 pl-1.5">{shortHour(h)}</span>)}</span></div>
              {rooms.map(r => (
                <div key={r.id} role="group" aria-label={r.name} className="grid grid-cols-[var(--name)_1fr] border-t border-line">
                  <div className="sticky left-0 z-20 border-r border-line bg-white px-4 py-3 text-[0.95rem] leading-snug"><strong className="block font-semibold">{r.name}</strong><span className="text-sm text-body">{r.capacity} seats</span></div>
                  <div data-room={r.id} className="relative min-h-18">
                    <div className="absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}>{hourList(open, close - 1).map(h => { const can = bookable(h) && free(r.id, h); return <button key={h} type="button" tabIndex={-1} disabled={!can} onClick={() => startNew(r.id, h)} aria-label={`Book ${r.name} at ${shortHour(h)}`} className={`border-l border-line ${can ? 'hover:bg-tint' : bookable(h) ? '' : 'bg-mist'}`} /> })}</div>
                    {blocks.filter(b => b.room === r.id).map(b => { const a = Math.max(open, b.from), z = Math.min(close, b.to); return z > a && <button key={b.id} type="button" onClick={() => show({ on: 'blocked', id: b.id })} aria-label={`${r.name} out of use, ${b.reason}, ${b.when}`} title={b.reason} style={{ left: left(a), width: `${((z - a) / size) * 100}%` }} className={`absolute inset-y-0 z-1 overflow-hidden px-2.5 py-1.5 text-left text-[0.8125rem] leading-snug font-semibold focus-visible:-outline-offset-3 ${stripes}`}><span className="block truncate">{b.reason}</span></button> })}
                    {events.filter(e => e.room === r.id).map(e => (
                      <button key={e.id} type="button" onPointerDown={p => drag(p, e, 'move')} onClick={() => { if (!dragged.current) show({ on: 'booking', id: e.id, draft: base(e) }) }} aria-pressed={picked?.id === e.id} aria-label={`${e.name}, ${hoursText(e.from, e.to)}, ${e.text}`} title={`${e.name}, ${hoursText(e.from, e.to)}`}
                        style={{ left: `calc(${left(e.from)} + 3px)`, width: `calc(${((e.to - e.from) / size) * 100}% - 5px)` }} className={`absolute inset-y-1.5 z-2 overflow-hidden rounded-lg px-2.5 py-1 text-left text-[0.8125rem] leading-snug select-none ${looks[e.kind]} ${e.movable ? 'cursor-grab active:cursor-grabbing' : ''} ${picked?.id === e.id ? 'outline-2 outline-current' : ''}`}>
                        <strong className="block truncate font-semibold">{e.name}</strong><span className="block truncate">{e.text}</span>
                        {e.movable && <span aria-hidden="true" onPointerDown={p => drag(p, e, 'end')} className="absolute inset-y-0 right-0 w-2.5 cursor-ew-resize rounded-r-lg hover:bg-black/15 pointer-coarse:hidden" />}
                      </button>))}
                    {red?.room === r.id && <div aria-hidden="true" style={{ left: `calc(${left(red.from)} + 3px)`, width: `calc(${((red.to - red.from) / size) * 100}% - 5px)` }} className="pointer-events-none absolute inset-y-1.5 z-10 overflow-hidden rounded-lg bg-brand/92 px-2.5 py-1 text-[0.8125rem] leading-snug text-white"><strong className="block truncate font-semibold">{ghost || d ? 'New time' : slot?.on === 'block' ? 'Out of use' : 'New booking'}</strong><span className="block truncate">{hoursText(red.from, red.to)}</span></div>}
                  </div>
                </div>))}
              {now !== null && now > open && now < close && <div aria-hidden="true" className="pointer-events-none absolute top-10 bottom-0 z-10 w-0.5 bg-brand" style={{ left: `calc(var(--name) + (100% - var(--name)) * ${(now - open) / size})` }} />}
            </div>
          </div>
          <ul aria-label="Colours" className="flex flex-wrap gap-2 border-t border-line px-4 py-3.5"><li><Chip tone="green">Paid</Chip></li><li><Chip tone="blue">Checked in</Chip></li><li><Chip tone="amber">To collect or late</Chip></li><li><Chip tone="plum">Member hours</Chip></li><li><span className={`rounded-md px-2 py-0.5 text-[0.8125rem] leading-snug font-semibold ${stripes}`}>Out of use</span></li></ul>
        </section>

        <div ref={panel} className="min-w-0 scroll-mt-20 scroll-mb-20">
          {sel && (picked || off || slot) ? (
            <Card title={<span className="outline-none" tabIndex={-1}>{picked?.name ?? (off ? room(off.room)?.name : slot!.on === 'new' ? 'New booking' : 'Out of use')}</span>} action={<button type="button" onClick={() => show(null)} className="min-h-9 rounded-md px-2 text-sm font-semibold hover:bg-mist">Close</button>}>
              {picked && d && <>
                <p className="mb-1 text-[0.95rem]">{room(picked.room)?.name}, {hoursText(picked.from, picked.to)}</p><p className="mb-4 text-sm text-body">{picked.ref}, {picked.text}</p>
                <div className="mb-4 flex flex-wrap gap-2.5">{picked.ready && <ActionForm action={checkIn} className="flex-1"><input type="hidden" name="id" value={picked.id} /><button className={`${btn} w-full`}>Check in</button></ActionForm>}<Link href={`/staff/bookings/${picked.id}/`} className={`${btnQuiet} flex-1`}>Open booking</Link></div>
                {picked.movable && <div className="border-t border-line pt-4"><ChangeForm key={picked.id} id={picked.id} base={base(picked)} draft={d} onDraft={draft => setSel({ on: 'booking', id: picked.id, draft })} onSaved={x => { if (x.day !== day) { setSel(null); setMoved(x.day) } }} hours={hours} started={picked.kind === 'in'} places={rooms.map(x => ({ id: x.id, name: x.name, note: `${x.capacity} seats` }))} /></div>}
              </>}
              {off && <><p className="font-semibold">Out of use: {off.reason}</p><p className="mt-1 mb-4 text-sm text-body">{off.when}</p>{off.to > (now ?? (past ? 99 : -1)) && <UnblockForm id={off.id} />}</>}
              {slot && r && <div className="space-y-3.5">
                <div role="group" aria-label="What to add" className="grid grid-cols-2 gap-0.5 rounded-[10px] bg-[#ecebe7] p-[3px]">{(['new', 'block'] as const).map(k => <button key={k} type="button" aria-pressed={slot.on === k} onClick={() => setSel({ ...slot, on: k })} className={`min-h-9.5 rounded-[7px] text-sm font-semibold ${slot.on === k ? 'bg-white shadow-[0_1px_2px_rgb(0_0_0/0.12)]' : 'text-body'}`}>{k === 'new' ? 'Booking' : 'Out of use'}</button>)}</div>
                <Field label="Room"><select name="room" value={slot.room} onChange={e => setSel({ ...slot, room: e.target.value })} className={input}>{rooms.map(x => <option key={x.id} value={x.id}>{x.name}, {x.capacity} seats</option>)}</select></Field>
                {slot.on === 'new' ? <>
                  <div className="grid grid-cols-2 gap-3"><Hours label="From" name="from" value={slot.from} from={hours.open} to={hours.close - 1} onChange={from => setSel({ ...slot, from, to: Math.min(hours.close, from + slot.to - slot.from) })} /><Hours label="To" name="to" value={slot.to} from={slot.from + 1} to={hours.close} onChange={to => setSel({ ...slot, to })} /></div>
                  <QuickBook key={slot.room + slot.from} type={r.type} space={r.id} day={day} from={slot.from} to={slot.to} hourly total={gst.included ? net : Math.round((net * (100 + gst.percent)) / 100)} />
                </> : <BlockForm space={slot.room} from={`${day}T${hh(slot.from)}`} to={`${day}T${hh(slot.to)}`} />}
              </div>}
            </Card>
          ) : moved ? <Card title="Saved"><p>The booking is now on another day. <Link href={`/staff/calendar/?day=${moved}`} className="font-semibold text-brand-dark underline underline-offset-2">Open that day</Link></p></Card> : (
            <Card title="Choose a booking or a free hour"><p className="mb-4 text-body">Choose a booking to see it, check the person in or change it. On a computer you can also drag it, or pull its right edge to make it longer.</p>{bookable(hours.close - 1) && <button type="button" onClick={firstFree} className={`${btn} w-full`}>New booking</button>}</Card>
          )}
        </div>
      </div>
    </>
  )
}
