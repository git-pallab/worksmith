'use client'

import Link from 'next/link'
import { startTransition, useOptimistic, useState } from 'react'
import { moveLead } from '@/app/staff/actions'
import { Chip, type Tone } from './kit'

export type BoardLead = { id: string; name: string; company: string | null; status: string; text: string; hint?: [string, Tone] }
const columns = [['new', 'New'], ['contacted', 'Contacted'], ['tour_scheduled', 'Tour booked'], ['quote_sent', 'Quote sent'], ['won', 'Won in the last 30 days']]
const targets = [['new', 'New'], ['contacted', 'Contacted'], ['tour_scheduled', 'Tour booked'], ['quote_sent', 'Quote sent'], ['won', 'Won'], ['lost', 'Lost']]

/** Leads by status. A card moves by dragging, or with its menu, which also works with a keyboard and on a phone. */
export function LeadBoard({ leads }: { leads: BoardLead[] }) {
  const [shown, change] = useOptimistic(leads, (all, m: { id: string; status: string }) => all.map(l => (l.id === m.id ? { ...l, status: m.status } : l)))
  const [over, setOver] = useState(''), [said, setSaid] = useState<{ text: string; bad?: boolean } | null>(null)
  const move = (id: string, status: string) => {
    const lead = shown.find(l => l.id === id)
    if (!lead || lead.status === status) return
    startTransition(async () => {
      change({ id, status })
      const r = await moveLead(id, status), to = targets.find(([k]) => k === status)![1]
      setSaid(r?.error ? { text: r.error, bad: true } : { text: `${lead.name} moved to ${to}.` })
    })
  }
  return (
    <>
      <p role="status" className={`text-[0.95rem] font-semibold not-empty:mb-3 ${said?.bad ? 'text-brand-dark' : 'text-good'}`}>{said?.text}</p>
      <div className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-3 sm:-mx-8 sm:scroll-px-8 sm:px-8 xl:mx-0 xl:grid xl:grid-cols-5 xl:overflow-visible xl:px-0">{columns.map(([status, title]) => { const cards = shown.filter(l => l.status === status); return (
        <section key={status} aria-label={title} onDragOver={e => { e.preventDefault(); setOver(status) }} onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver('') }} onDrop={e => { e.preventDefault(); setOver(''); move(e.dataTransfer.getData('text/plain'), status) }}
          className={`w-72 shrink-0 snap-start rounded-xl p-2 xl:w-auto xl:min-w-0 ${over === status ? 'bg-info-soft outline-2 outline-info' : 'bg-[#ecebe7]'}`}>
          <h2 className="flex items-center justify-between gap-2 px-2 pt-1.5 pb-2.5 text-[0.95rem]">{title}<span className="font-semibold text-body">{cards.length}</span></h2>
          <ul className="min-h-24 space-y-2">{cards.map(l => (
            <li key={l.id} draggable onDragStart={e => { e.dataTransfer.setData('text/plain', l.id); e.dataTransfer.effectAllowed = 'move' }} className="relative cursor-grab rounded-lg border border-line bg-white p-3 hover:border-black/30">
              <Link href={`/staff/leads/${l.id}/`} draggable={false} className="block font-semibold wrap-anywhere after:absolute after:inset-0 hover:text-brand-dark">{l.name}</Link>{l.company && <p className="text-sm text-body wrap-anywhere">{l.company}</p>}<p className="mt-1.5 text-[0.95rem]">{l.text}</p>
              {l.hint && <p className="mt-2 [&>span]:whitespace-normal"><Chip tone={l.hint[1]}>{l.hint[0]}</Chip></p>}
              <select aria-label={`Move ${l.name} to`} value={l.status} onChange={e => move(l.id, e.target.value)} className="relative z-1 mt-2.5 min-h-9 w-full rounded-md border border-line bg-mist px-2 text-sm font-semibold">{targets.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
            </li>))}</ul>
        </section>) })}</div>
    </>
  )
}
