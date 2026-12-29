'use client'

import Form from 'next/form'
import { useEffect, useState } from 'react'
import type { Hours, SpaceType } from '@/lib/catalog'
import { hourLabel, isoDay } from '@/lib/format'
import { firstOpenDay, hh } from '@/lib/hours'
import { spaces } from '@/lib/spaces'
import { Field, input } from './app/kit'
import { Icon, type IconName } from './icon'
import { buttonClass } from './ui'

const Boxed = ({ icon, children }: { icon: IconName; children: React.ReactNode }) => <span className="relative block"><Icon name={icon} className="pointer-events-none absolute top-1/2 left-3 size-4.5 -translate-y-1/2 text-body" />{children}</span>

/** Opens the booking page with these answers filled in. */
export function SpaceSearch({ types, hours }: { types: SpaceType[]; hours: Hours }) {
  const start = types.find(t => t.slug === 'meeting-rooms') ?? types[0]
  const [slug, setSlug] = useState(start.slug)
  const [date, setDate] = useState('')
  const [today, setToday] = useState('')
  // Chosen in the browser, because "today" on a pre-built page could be old.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setToday(isoDay()); setDate(d => d || firstOpenDay(hours)) }, [hours])
  const hourly = types.find(t => t.slug === slug)!.unit === 'hour', box = `${input} min-h-11.5 pl-10`
  return (
    <Form action="/booking-space/" aria-label="Find a space" className="grid items-end gap-3.5 rounded-xl bg-white p-5 shadow-[0_18px_44px_rgb(0_0_0/0.16)] sm:grid-cols-2 sm:p-6 lg:grid-cols-[1.2fr_1fr_1fr_0.8fr_1.1fr]">
      <Field label="What do you need?"><Boxed icon="armchair"><select name="space" value={slug} onChange={e => setSlug(e.target.value)} className={box}>{types.map(t => <option key={t.slug} value={t.slug}>{spaces.find(s => s.slug === t.slug)?.name ?? t.name}</option>)}</select></Boxed></Field>
      <Field label="Date"><Boxed icon="calendar-days"><input type="date" name="date" min={today} value={date} onChange={e => setDate(e.target.value)} className={box} /></Boxed></Field>
      <Field label="Start"><Boxed icon="clock">{hourly ? <select key="hours" name="from" defaultValue={hh(Math.min(hours.open + 1, hours.close - 1))} className={box}>{Array.from({ length: hours.close - hours.open }, (_, i) => hours.open + i).map(h => <option key={h} value={hh(h)}>{hourLabel(h)}</option>)}</select> : <select key="day" disabled className={box}><option>All day</option></select>}</Boxed></Field>
      <Field label={hourly ? 'People' : 'Desks'}><Boxed icon="users-round"><input type="number" name="people" inputMode="numeric" min={1} max={50} defaultValue={hourly ? 4 : 1} key={String(hourly)} className={box} /></Boxed></Field>
      <button className={buttonClass('red', 'min-h-11.5! whitespace-nowrap sm:max-lg:col-span-2')}><Icon name="search" className="size-4.5" />Check your time</button>
    </Form>
  )
}
