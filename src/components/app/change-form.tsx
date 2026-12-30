'use client'

import { useEffect, useState, useTransition } from 'react'
import { changeBooking, checkChange } from '@/app/staff/calendar-actions'
import type { ChangeCheck, Draft } from '@/lib/calendar'
import { money } from '@/lib/format'
import { dayText, shortHour } from '@/lib/hours'
import { btn, Field, input } from './kit'
import { LineBones } from './skeleton'

export const hourList = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i)
export const Hours = ({ label, name, value, from, to, onChange }: { label: string; name: string; value: number; from: number; to: number; onChange: (h: number) => void }) => (
  <Field label={label}><select name={name} value={value} onChange={e => onChange(+e.target.value)} className={input}>{hourList(Math.min(from, value), Math.max(to, value)).map(h => <option key={h} value={h}>{shortHour(h)}</option>)}</select></Field>
)

type Props = {
  id: string; base: Draft; draft: Draft; onDraft: (d: Draft) => void; onSaved?: (d: Draft) => void
  hours: { open: number; close: number }; places: { id: string; name: string; note?: string }[]; started: boolean
}
const same = (a: Draft, b: Draft) => (['space', 'day', 'end', 'from', 'to'] as const).every(k => a[k] === b[k])

/** Day, time and place of a booking. Before anything is saved it shows whether that is possible and what it costs. */
export function ChangeForm({ id, base, draft, onDraft, onSaved, hours, places, started }: Props) {
  const [answer, setAnswer] = useState<{ key: string; error?: string; check?: ChangeCheck }>({ key: '' })
  const [keep, setKeep] = useState(false), [said, setSaid] = useState<{ ok?: string; error?: string } | null>(null)
  const [saving, start] = useTransition()
  const key = JSON.stringify([id, draft]), changed = !same(base, draft), hourly = draft.from !== undefined
  const set = (d: Partial<Draft>) => { setSaid(null); setKeep(false); onDraft({ ...draft, ...d }) }

  useEffect(() => {
    if (!changed) return
    let old = false
    const timer = setTimeout(async () => { const r = await checkChange(id, draft).catch(() => ({ error: 'We could not check this. Please try again.' })); if (!old) setAnswer({ key, ...r }) }, 250)
    return () => { old = true; clearTimeout(timer) }
    // `key` stands for the booking and everything chosen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, changed])

  const now = changed && answer.key === key ? answer : null, c = now?.check
  const save = () => start(async () => { const r = await changeBooking(id, draft, keep); setSaid(r); if (r?.ok) onSaved?.(draft) })
  const option = (k: boolean, title: string, detail: string) => (
    <label className={`flex cursor-pointer items-start gap-2.5 rounded-lg border-2 px-3 py-2.5 ${keep === k ? 'border-brand bg-tint' : 'border-line'}`}><input type="radio" name={`price-${id}`} checked={keep === k} onChange={() => setKeep(k)} className="mt-1 size-4 accent-brand" /><span><span className="block font-semibold">{title}</span><span className="block text-sm text-body">{detail}</span></span></label>
  )
  const effect = (p: number) => !c ? '' : p > c.paid ? `${money(p - c.paid)} to collect` : p < c.paid ? `${money(c.paid - p)} goes back to the customer, with a credit note` : 'Nothing to collect or refund'
  return (
    <div className="space-y-3.5">
      {hourly ? <>
        <Field label="Room"><select name="change-room" value={draft.space} onChange={e => set({ space: e.target.value })} className={input}>{places.map(p => <option key={p.id} value={p.id}>{p.name}{p.note && `, ${p.note}`}</option>)}</select></Field>
        <Field label="Day"><input type="date" name="change-day" value={draft.day} disabled={started} onChange={e => e.target.value && set({ day: e.target.value })} className={input} /></Field>
        <div className="grid grid-cols-2 gap-3">
          {started ? <Field label="From"><input value={shortHour(draft.from!)} disabled className={input} /></Field> : <Hours label="From" name="change-from" value={draft.from!} from={hours.open} to={hours.close - 1} onChange={from => set({ from, to: Math.min(Math.max(hours.close, draft.to!), from + (draft.to! - draft.from!)) })} />}
          <Hours label="To" name="change-to" value={draft.to!} from={draft.from! + 1} to={hours.close} onChange={to => set({ to })} />
        </div>
      </> : <div className="grid gap-3 sm:grid-cols-2">
        <Field label="First day"><input type="date" name="change-day" value={draft.day} disabled={started} onChange={e => e.target.value && set({ day: e.target.value, end: draft.end! < e.target.value || draft.end === draft.day ? e.target.value : draft.end })} className={input} /></Field>
        <Field label="Last day"><input type="date" name="change-end" value={draft.end} min={draft.day} onChange={e => e.target.value && set({ end: e.target.value })} className={input} /></Field>
        {places.length > 0 && <Field label="Desk" className="sm:col-span-2"><select name="change-room" value={draft.space ?? ''} onChange={e => set({ space: e.target.value || undefined })} className={input}><option value="">Same desk if it is free</option>{places.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>}
      </div>}
      <div aria-live="polite" className="space-y-3 empty:hidden">
        {changed && !now && <LineBones />}
        {now?.error && <p className="text-sm font-semibold text-brand-dark">{now.error}</p>}
        {c && <><p className="text-[0.95rem]"><strong>{c.places}</strong>, {dayText(draft.day)}{hourly ? `, ${shortHour(draft.from!)} to ${shortHour(draft.to!)}` : draft.end !== draft.day ? ` to ${dayText(draft.end!)}` : ''} is free.{c.hours > 0 ? ` Uses ${c.hours} included hour${c.hours > 1 ? 's' : ''}.` : c.new_price === c.old_price && ' The price stays the same.'}</p>
          {c.new_price !== c.old_price && <fieldset className="space-y-2"><legend className="mb-1.5 text-sm font-semibold">Price</legend>{option(false, `New price, ${money(c.new_price)}`, effect(c.new_price))}{option(true, `Keep ${money(c.old_price)}`, effect(c.old_price))}</fieldset>}</>}
      </div>
      {said?.error && <p role="alert" className="text-sm font-semibold text-brand-dark">{said.error}</p>}
      {said?.ok && <p role="status" className="text-sm font-semibold text-good">{said.ok}</p>}
      {changed && <div className="flex flex-wrap gap-2.5"><button type="button" onClick={save} disabled={!c || saving} className={`${btn} flex-1`}>{saving ? 'Saving…' : 'Save change'}</button><button type="button" onClick={() => { setSaid(null); onDraft(base) }} className="min-h-11 rounded-lg px-3 font-semibold hover:bg-mist">Undo</button></div>}
    </div>
  )
}

/** For pages without a calendar, such as the booking itself. */
export function ChangeBox(p: Omit<Props, 'draft' | 'onDraft'>) {
  const [draft, setDraft] = useState(p.base)
  return <ChangeForm {...p} draft={draft} onDraft={setDraft} />
}
