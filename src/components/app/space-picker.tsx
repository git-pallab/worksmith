'use client'

import { useEffect, useState } from 'react'
import type { Hours, SpaceType } from '@/lib/catalog'
import { hourLabel, isoDay, money } from '@/lib/format'
import { Field, input } from './kit'

type Free = { space_id: string; name: string; capacity: number; available: boolean; total_paise: number }
export type Selection = { type: string; start: string; end?: string; from?: string; to?: string; quantity: number; space?: string; label: string; total: number }

const hh = (h: number) => `${String(h).padStart(2, '0')}:00`
const isOpen = (d: string, h: Hours) => h.openDays.includes(new Date(d + 'T00:00:00Z').getUTCDay()) && !h.closures.includes(d)
const plusDay = (d: string) => new Date(Date.parse(d + 'T00:00:00Z') + 864e5).toISOString().slice(0, 10)

function firstOpenDay(h: Hours) {
  let d = isoDay()
  const hourNow = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', timeZone: 'Asia/Kolkata' }).format(new Date()))
  if (hourNow >= h.close - 1) d = plusDay(d)
  for (let i = 0; i < 60 && !isOpen(d, h); i++) d = plusDay(d)
  return d
}

export function SpacePicker({ types, hours, initial, onChange }: { types: SpaceType[]; hours: Hours; initial?: string; onChange: (s: Selection | null) => void }) {
  const [slug, setSlug] = useState(types.find(t => t.slug === initial)?.slug ?? types[0].slug)
  const t = types.find(x => x.slug === slug)!
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [from, setFrom] = useState(hours.open + 1)
  const [len, setLen] = useState(t.min_units)
  const [qty, setQty] = useState(1)
  const [space, setSpace] = useState('')
  const [result, setResult] = useState<{ key: string; spaces?: Free[]; error?: string }>({ key: '' })
  const [reload, setReload] = useState(0)
  const [mounted, setMounted] = useState(false)

  // Chosen in the browser, because "today" on a pre-built page could be old.
  // Only when empty: signing in refreshes the page data and must not change the chosen date.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setStart(s => s || firstOpenDay(hours)); setMounted(true) }, [hours])

  const hourly = t.unit === 'hour', multi = t.slug === 'flexible-desks'
  const hoursLen = Math.max(t.min_units, Math.min(len, hours.close - from))
  const params = new URLSearchParams({ type: slug, start, ...(hourly ? { from: hh(from), to: hh(from + hoursLen) } : multi && end ? { end } : {}) }).toString()
  const closed = start && !isOpen(start, hours) ? 'We are closed on that day. Please choose another date.' : multi && end && (end < start || !isOpen(end, hours)) ? (end < start ? 'The last day must be after the first day.' : 'We are closed on the last day you chose.') : ''

  useEffect(() => {
    if (!start || closed) return
    const stop = new AbortController()
    fetch('/api/availability/?' + params, { signal: stop.signal })
      .then(r => r.json()).then(d => setResult({ key: params, ...d }))
      .catch(e => { if (e.name !== 'AbortError') setResult({ key: params, error: 'Could not check availability. Please try again.' }) })
    return () => stop.abort()
  }, [params, start, closed, reload])

  // Availability changes while people look at the page.
  useEffect(() => { const id = setInterval(() => document.hidden || setReload(n => n + 1), 30000); return () => clearInterval(id) }, [])

  const current = result.key === params && !closed ? result : null
  const free = current?.spaces?.filter(s => s.available) ?? []
  const quantity = Math.min(qty, Math.max(free.length, 1))
  const chosen = free.find(s => s.space_id === space)
  const total = hourly ? chosen?.total_paise ?? 0 : free.slice(0, quantity).reduce((n, s) => n + s.total_paise, 0)
  const ready = hourly ? !!chosen : free.length > 0
  const label = hourly ? chosen?.name ?? '' : `${quantity} desk${quantity > 1 ? 's' : ''}`

  useEffect(() => {
    onChange(ready ? { type: slug, start, quantity: hourly ? 1 : quantity, label, total, ...(hourly ? { from: hh(from), to: hh(from + hoursLen), space } : multi && end ? { end } : {}) } : null)
  }, [ready, slug, start, end, from, hoursLen, quantity, space, label, total, hourly, multi, onChange])

  const starts = Array.from({ length: hours.close - hours.open - t.min_units + 1 }, (_, i) => hours.open + i)
  // Locked until the page is ready, so a choice made too early on a slow phone cannot be lost.
  return (
    <fieldset disabled={!mounted} className="min-w-0 space-y-6">
      <fieldset>
        <legend className="mb-3 font-semibold">What do you need?</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {types.map(x => (
            <label key={x.slug} className={`cursor-pointer border p-3 has-focus-visible:outline-3 has-focus-visible:outline-brand ${x.slug === slug ? 'border-brand bg-brand/5' : 'border-black/15 bg-white hover:border-brand'}`}>
              <input type="radio" name="space-kind" value={x.slug} checked={x.slug === slug} onChange={() => { setSlug(x.slug); setLen(x.min_units); setFrom(f => Math.min(f, hours.close - x.min_units)); setSpace('') }} className="sr-only" />
              <span className="block font-semibold">{x.name}</span><span className="text-sm text-body">{money(x.price_paise)} / {x.unit}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={multi ? 'First day' : 'Date'}><input type="date" className={input} value={start} min={isoDay()} onChange={e => setStart(e.target.value)} /></Field>
        {multi && <Field label="Last day (optional)"><input type="date" className={input} value={end} min={start} onChange={e => setEnd(e.target.value)} /></Field>}
        {hourly && <>
          <Field label="Start time"><select className={input} value={from} onChange={e => setFrom(+e.target.value)}>{starts.map(h => <option key={h} value={h}>{hourLabel(h)}</option>)}</select></Field>
          <Field label="How long"><select className={input} value={hoursLen} onChange={e => setLen(+e.target.value)}>{Array.from({ length: hours.close - from - t.min_units + 1 }, (_, i) => t.min_units + i).map(n => <option key={n} value={n}>{n} hour{n > 1 ? 's' : ''}</option>)}</select></Field>
        </>}
        {!hourly && <Field label="Desks"><input type="number" className={input} min={1} max={Math.max(1, Math.min(50, free.length))} value={qty} onChange={e => setQty(Math.max(1, Math.min(50, +e.target.value || 1)))} /></Field>}
      </div>
      <div aria-live="polite">
        {closed || current?.error ? <p className="font-medium text-brand">{closed || current?.error}</p>
          : !current?.spaces ? <p className="text-body">Checking availability…</p>
          : !hourly ? <p className="font-semibold" data-testid="free">{free.length ? <><span className="text-green-700">{free.length} of {current.spaces.length} desks free</span>{quantity < qty && `, so we selected ${quantity}`}</> : <span className="text-brand">All desks are booked for this date.</span>}</p>
          : <ul className="grid gap-2 sm:grid-cols-2">{current.spaces.map(s => (
              <li key={s.space_id}><label className={`flex min-h-16 items-center justify-between gap-3 border p-3 has-focus-visible:outline-3 has-focus-visible:outline-brand ${!s.available ? 'bg-black/5 text-body' : s.space_id === space ? 'cursor-pointer border-brand bg-brand/5' : 'cursor-pointer border-black/15 bg-white hover:border-brand'}`}>
                <input type="radio" name="space" value={s.space_id} checked={s.available && s.space_id === space} disabled={!s.available} onChange={() => setSpace(s.space_id)} className="sr-only" />
                <span><span className="block font-semibold">{s.name}</span><span className="text-sm">Up to {s.capacity} people</span></span>
                <span className="text-right text-sm font-semibold">{s.available ? money(s.total_paise) : 'Booked'}</span>
              </label></li>))}</ul>}
      </div>
    </fieldset>
  )
}
