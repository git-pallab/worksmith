'use client'

import Link from 'next/link'
import { useEffect, useState, useTransition } from 'react'
import { staffBook } from '@/app/staff/actions'
import { findCustomers } from '@/app/staff/calendar-actions'
import type { Customer } from '@/lib/calendar'
import { money } from '@/lib/format'
import { hh } from '@/lib/hours'
import { btn, Field, input, textLink } from './kit'

/** Books one place that is already chosen, on the calendar or the floor plan. */
export function QuickBook({ type, space, day, from, to, total, hourly }: { type: string; space: string; day: string; from?: number; to?: number; total: number; hourly: boolean }) {
  const [who, setWho] = useState({ name: '', phone: '', email: '' }), [found, setFound] = useState<Customer[]>([]), [typed, setTyped] = useState('')
  const [method, setMethod] = useState('unpaid'), [notes, setNotes] = useState('')
  const [said, setSaid] = useState<{ id?: string; error?: string } | null>(null)
  const [saving, start] = useTransition()
  useEffect(() => {
    if (typed.trim().length < 2) return
    let old = false
    const timer = setTimeout(async () => { const r = await findCustomers(typed).catch(() => []); if (!old) setFound(r) }, 250)
    return () => { old = true; clearTimeout(timer) }
  }, [typed])
  if (said?.id) return <p role="status" className="font-semibold text-good">Booked. <Link href={`/staff/bookings/${said.id}/`} className={textLink}>Open the booking</Link></p>
  const list = typed.trim().length < 2 ? [] : found
  const save = (e: React.FormEvent) => {
    e.preventDefault()
    start(async () => {
      setSaid(null)
      setSaid(await staffBook({ type, space, start: day, ...(hourly ? { from: hh(from!), to: hh(to!) } : {}), quantity: 1, ...who, method, notes, billing: { billing_name: '', gstin: '', billing_address: '' } }))
    })
  }
  return (
    <form onSubmit={save} noValidate className="space-y-3.5">
      <div><Field label="Customer name"><input name="name" value={who.name} maxLength={120} autoComplete="off" onChange={e => { setWho({ ...who, name: e.target.value }); setTyped(e.target.value) }} className={input} /></Field>
        <div aria-live="polite">{list.length > 0 && <ul aria-label="People who booked before" className="mt-1.5 divide-y divide-line overflow-hidden rounded-lg border border-line">{list.map(c => <li key={c.email + c.name + c.phone}><button type="button" onClick={() => { setWho({ name: c.name, phone: c.phone, email: c.email }); setTyped(''); setFound([]) }} className="w-full px-3 py-2 text-left hover:bg-mist focus-visible:-outline-offset-3"><span className="block font-semibold">{c.name}</span><span className="block text-sm text-body">{[c.phone, c.email, `${c.visits} booking${c.visits > 1 ? 's' : ''}`].filter(Boolean).join(', ')}</span></button></li>)}</ul>}</div></div>
      <Field label="Phone (optional)"><input name="phone" type="tel" value={who.phone} onChange={e => setWho({ ...who, phone: e.target.value })} className={input} /></Field>
      <Field label="Email (optional)"><input name="email" type="email" value={who.email} onChange={e => setWho({ ...who, email: e.target.value })} className={input} /></Field>
      <Field label="Payment"><select name="method" value={method} onChange={e => setMethod(e.target.value)} className={input}><option value="unpaid">Not paid yet</option><option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option><option value="bank_transfer">Bank transfer</option>{hourly && <option value="membership">Included membership hours</option>}</select></Field>
      <Field label="Note (optional)"><input name="notes" value={notes} maxLength={1000} onChange={e => setNotes(e.target.value)} className={input} /></Field>
      <p className="flex justify-between border-t border-line pt-3 font-semibold"><span>Total with GST</span><span>{method === 'membership' ? 'Included hours' : money(total)}</span></p>
      {said?.error && <p role="alert" className="text-sm font-semibold text-brand-dark">{said.error}</p>}
      <button disabled={saving} className={`${btn} w-full`}>{saving ? 'Booking…' : 'Save booking'}</button>
    </form>
  )
}
