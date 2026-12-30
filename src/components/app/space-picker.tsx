'use client'

import { useEffect, useId, useRef, useState } from 'react'
import type { Hours, SpaceType } from '@/lib/catalog'
import { hourLabel, isoDay, money } from '@/lib/format'
import { dayText, firstOpenDay, hh, isOpen, plusDays, shortHour } from '@/lib/hours'
import { Card, Field, input } from './kit'
import { LineBones, RoomBones } from './skeleton'

type Desk = { space_id: string; available: boolean; total_paise: number }
type Room = { space_id: string; name: string; capacity: number; price_paise: number; taken: number[] }
type Pick = { space: string; at: number; len: number }
export type Selection = { type: string; start: string; end?: string; from?: string; to?: string; quantity: number; space?: string; label: string; line: string; total: number }
/** What the visitor already told us, for example in the search on the homepage. */
export type Wish = { space?: string; date?: string; from?: number; people?: number }

const choice = 'flex flex-col items-center justify-center rounded-lg border-2 px-2 text-center text-[0.95rem] leading-snug has-focus-visible:outline-3 has-focus-visible:outline-[#1b5795]'
const chosen = 'border-brand bg-tint', free = 'border-line bg-white hover:border-black/40'

/** `showCounts` is for staff only. Customers never see how many desks are free. */
export function SpacePicker({ types, hours, wish = {}, showCounts, onChange }: { types: SpaceType[]; hours: Hours; wish?: Wish; showCounts?: boolean; onChange: (s: Selection | null) => void }) {
  const [slug, setSlug] = useState(types.find(t => t.slug === wish.space)?.slug ?? types[0].slug)
  const t = types.find(x => x.slug === slug)!, hourly = t.unit === 'hour', multi = t.slug === 'flexible-desks'
  const [start, setStart] = useState('')
  const [strip, setStrip] = useState('') // first of the seven days shown as buttons
  const [end, setEnd] = useState('')
  const [count, setCount] = useState(String(wish.people ?? 1))
  const [pick, setPick] = useState<Pick | null>(null)
  const [note, setNote] = useState('')
  const [result, setResult] = useState<{ key: string; rooms?: Room[]; spaces?: Desk[]; error?: string }>({ key: '' })
  const [reload, setReload] = useState(0)
  const [mounted, setMounted] = useState(false)
  const wanted = useRef(wish.from)
  const id = useId()

  // Chosen in the browser, because "today" on a pre-built page could be old.
  // Only when empty: signing in refreshes the page data and must not change the chosen date.
  useEffect(() => {
    const first = firstOpenDay(hours), day = wish.date && wish.date >= isoDay() ? wish.date : first
    /* eslint-disable react-hooks/set-state-in-effect */
    setStart(s => s || day); setStrip(s => s || (day < plusDays(isoDay(), 7) ? isoDay() : day)); setMounted(true)
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [hours, wish.date])

  const people = Math.max(1, Math.min(hourly ? 500 : 50, Math.floor(+count) || 1))
  const url = !start ? '' : hourly ? '/api/day-slots/?' + new URLSearchParams({ type: slug, day: start }) : '/api/availability/?' + new URLSearchParams({ type: slug, start, ...(multi && end ? { end } : {}) })
  const closed = !start ? '' : !isOpen(start, hours) ? 'We are closed on that day. Please choose another date.' : multi && end && end < start ? 'The last day must be after the first day.' : multi && end && !isOpen(end, hours) ? 'We are closed on the last day you chose.' : ''

  /** A room can be booked from `at` for `len` hours. */
  const fits = (r: Room, at: number, len: number) => at >= hours.open && at + len <= hours.close && !r.taken.some(h => h >= at && h < at + len)

  useEffect(() => {
    if (!url || closed) return
    const stop = new AbortController()
    fetch(url, { signal: stop.signal }).then(r => r.json()).then((d: { rooms?: Room[]; spaces?: Desk[]; error?: string }) => {
      setResult({ key: url, ...d })
      const at = wanted.current
      if (at === undefined || !d.rooms) return
      wanted.current = undefined // only once; after that people choose for themselves
      const r = d.rooms.find(r => r.capacity >= people && fits(r, at, t.min_units))
      if (r) setPick({ space: r.space_id, at, len: t.min_units })
      else setNote(`${hourLabel(at)} is not available on this day. Please choose another time below.`)
    }).catch(e => { if (e.name !== 'AbortError') setResult({ key: url, error: 'We could not check the times. Please try again.' }) })
    return () => stop.abort()
    // `people`, `fits` and `t` only matter for the first answer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, closed, reload])

  // Availability changes while people look at the page.
  useEffect(() => { const timer = setInterval(() => document.hidden || setReload(n => n + 1), 30000); return () => clearInterval(timer) }, [])

  const now = url && result.key === url && !closed ? result : null
  const room = now?.rooms?.find(r => r.space_id === pick?.space)
  const good = room && pick && room.capacity >= people && fits(room, pick.at, pick.len) ? pick : null
  const lost = !!pick && !!now?.rooms && (!room || !fits(room, pick.at, pick.len))
  const open = now?.spaces?.filter(s => s.available) ?? []
  const enough = open.length >= people

  const withGst = (p: number) => (hours.gst.included ? p : Math.round((p * (100 + hours.gst.percent)) / 100))
  const plural = (n: number, w: string) => `${n} ${w}${n > 1 ? 's' : ''}`
  const total = hourly ? (good && room ? withGst(room.price_paise * good.len) : 0) : open.slice(0, people).reduce((n, s) => n + s.total_paise, 0)
  const label = hourly ? room?.name ?? '' : plural(people, 'desk')
  const line = hourly ? (good && room ? `${money(room.price_paise)} × ${plural(good.len, 'hour')}` : '') : label
  const ready = hourly ? !!good : enough && open.length > 0
  const from = good ? hh(good.at) : undefined, to = good ? hh(good.at + good.len) : undefined, space = good?.space

  useEffect(() => {
    onChange(ready ? { type: slug, start, quantity: hourly ? 1 : people, label, line, total, ...(hourly ? { from, to, space } : multi && end ? { end } : {}) } : null)
  }, [ready, slug, start, end, from, to, people, space, label, line, total, hourly, multi, onChange])

  const chooseDay = (d: string) => { setStart(d); setPick(null); setNote(''); if (d && (d < strip || d > plusDays(strip, 6))) setStrip(d) }
  const chooseHour = (r: Room, h: number) => {
    setNote('')
    const mine = good?.space === r.space_id ? good : null
    if (mine && h >= mine.at + mine.len && fits(r, mine.at, h - mine.at + 1)) return setPick({ ...mine, len: h - mine.at + 1 })
    if (mine && h === mine.at && mine.len === t.min_units) return setPick(null)
    // Near closing time or a taken hour, a longer minimum still fits when it starts a little earlier.
    for (let at = h; at > h - t.min_units; at--) if (fits(r, at, t.min_units)) return setPick({ space: r.space_id, at, len: t.min_units })
    setNote(`${r.name} is booked for at least ${t.min_units} hours in a row, and that does not fit at ${hourLabel(h)}.`)
  }

  const days = strip ? Array.from({ length: 7 }, (_, i) => plusDays(strip, i)) : []
  // Locked until the page is ready, so a choice made too early on a slow phone cannot be lost.
  return (
    <fieldset disabled={!mounted} className="min-w-0 space-y-4.5"><legend className="sr-only">Choose a space and time</legend>
      <Card title={<span id={`${id}-what`}>What do you need?</span>}>
        <div role="radiogroup" aria-labelledby={`${id}-what`} className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {types.map(x => (
            <label key={x.slug} className={`${choice} min-h-16 cursor-pointer py-2.5 ${x.slug === slug ? chosen : free}`}>
              <input type="radio" name="space-kind" value={x.slug} checked={x.slug === slug} onChange={() => { setSlug(x.slug); setPick(null); setNote('') }} className="sr-only" />
              <strong className="font-semibold">{x.name}</strong><span className="text-sm text-body">{money(x.price_paise)} per {x.unit}</span>
            </label>
          ))}
        </div>
      </Card>

      <Card title={<span id={`${id}-when`}>When?</span>}>
        <div role="group" aria-labelledby={`${id}-when`} className="-mx-1 grid min-h-17 grid-cols-[repeat(7,minmax(4.75rem,1fr))] gap-2 overflow-x-auto p-1">
          {days.map(d => { const off = !isOpen(d, hours); return <button key={d} type="button" disabled={off} aria-pressed={d === start} aria-label={dayText(d, { weekday: 'long', day: 'numeric', month: 'long' }) + (off ? ', closed' : '')} onClick={() => chooseDay(d)} className={`${choice} min-h-15.5 ${off ? 'border-line bg-[#f1f0ed] text-body' : d === start ? chosen : free}`}><strong className="font-semibold">{dayText(d, { weekday: 'short' })}</strong><span>{off ? 'Closed' : dayText(d, { day: 'numeric', month: 'short' })}</span></button> })}
        </div>
        <div className="mt-4 grid gap-3.5 sm:grid-cols-3">
          <Field label={multi ? 'First day' : 'Or pick any date'}><input type="date" name="day" className={input} value={start} min={mounted ? isoDay() : undefined} onChange={e => chooseDay(e.target.value)} /></Field>
          {multi && <Field label="Last day (optional)"><input type="date" name="last-day" className={input} value={end} min={start} onChange={e => setEnd(e.target.value)} /></Field>}
          <Field label={hourly ? 'People' : 'Desks'}><input type="number" name="people" inputMode="numeric" className={input} min={1} max={hourly ? 500 : 50} value={count} onChange={e => setCount(e.target.value)} onBlur={() => setCount(String(people))} /></Field>
        </div>
      </Card>

      <Card title={hourly ? 'Choose your time' : 'Your desks'}>
        {hourly && <p className="mb-3.5 text-body">Choose a start, then a last hour if you need longer. Grey hours are taken{t.min_units > 1 && `. The shortest booking is ${t.min_units} hours`}.</p>}
        <div aria-live="polite">
          {closed || now?.error ? <p className="font-medium text-brand-dark">{closed || now?.error}</p>
            : !now ? start ? hourly ? <RoomBones /> : <LineBones /> : <p className="text-body">Choose a date.</p>
            : !hourly ? <p className="font-semibold" data-testid="free">{showCounts && `${open.length} of ${now.spaces!.length} desks free. `}{enough && open.length ? <span className="text-green-800">{plural(people, 'desk')} available for {multi && end && end !== start ? 'these dates' : 'this date'}.</span> : <span className="text-brand-dark">{open.length ? `We do not have ${people} desks together on ${multi && end ? 'these dates' : 'this date'}. Try fewer desks or another date.` : `Fully booked for ${multi && end ? 'these dates' : 'this date'}. Please choose another date.`}</span>}</p>
            : (note || lost) && <p className="mb-3 font-medium text-brand-dark">{note || 'That time was just taken. Please choose another one.'}</p>}
        </div>
        {hourly && now?.rooms && <div className="space-y-3.5">{now.rooms.map(r => {
          const small = r.capacity < people, mine = good?.space === r.space_id ? good : null
          return (
            <div key={r.space_id} className={`rounded-xl border-2 p-3.5 ${mine ? 'border-brand' : 'border-line'}`}>
              <p id={`${id}-${r.space_id}`} className="font-semibold">{r.name}</p><p className="text-[0.95rem] text-body">Up to {r.capacity} people{small && <strong className="font-semibold text-brand-dark">, too small for {people}</strong>}{r.price_paise !== t.price_paise && `, ${money(r.price_paise)} per hour`}</p>
              {!small && <div role="group" aria-labelledby={`${id}-${r.space_id}`} className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(4.25rem,1fr))] gap-1.5">
                {Array.from({ length: hours.close - hours.open }, (_, i) => hours.open + i).map(h => { const taken = r.taken.includes(h), on = !!mine && h >= mine.at && h < mine.at + mine.len; return <button key={h} type="button" disabled={taken} aria-pressed={on} aria-label={`${hourLabel(h)} to ${hourLabel(h + 1)}${taken ? ', taken' : ''}`} onClick={() => chooseHour(r, h)} className={`min-h-11.5 rounded-md border text-sm font-semibold ${on ? 'border-brand bg-brand text-white' : taken ? 'border-transparent bg-[#e9e7e2] text-body line-through' : 'border-black/20 bg-white hover:border-ink'}`}>{shortHour(h)}</button> })}
              </div>}
            </div>
          )
        })}{!now.rooms.length && <p className="text-body">There is no room to book here right now. Please choose another kind of space.</p>}</div>}
      </Card>
    </fieldset>
  )
}
