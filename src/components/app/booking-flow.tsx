'use client'

import Image from 'next/image'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState, useTransition } from 'react'
import { holdBooking } from '@/app/customer-actions'
import type { Hours, SpaceType } from '@/lib/catalog'
import { hourLabel, money } from '@/lib/format'
import { dayText } from '@/lib/hours'
import { spaceImage } from '@/lib/spaces'
import { Icon } from '../icon'
import { PageHead } from '../ui'
import { EmailCode } from './email-code'
import { btn, btnQuiet, Card, Field, input } from './kit'
import { SpacePicker, type Selection, type Wish } from './space-picker'
import { Steps } from './steps'

const when = (s: Selection) => s.from ? `${dayText(s.start)}, ${hourLabel(parseInt(s.from))} to ${hourLabel(parseInt(s.to!))}` : s.end && s.end !== s.start ? `${dayText(s.start)} to ${dayText(s.end)}` : dayText(s.start)

export function BookingFlow({ types, hours, wish, me }: { types: SpaceType[]; hours: Hours; wish?: Wish; me: { email: string; name: string | null; phone: string | null } | null }) {
  const router = useRouter(), params = useSearchParams()
  const [sel, setSel] = useState<Selection | null>(null)
  const [error, setError] = useState('')
  const [pending, start] = useTransition()
  const top = useRef<HTMLDivElement>(null)
  // The step is part of the address, so the phone's Back button returns to the choice instead of leaving.
  const asked = params.get('step') === 'details', details = asked && !!sel

  const address = (step?: string) => { const p = new URLSearchParams(window.location.search); if (step) p.set('step', step); else p.delete('step'); return `?${p}` }
  // Opening or reloading the page always starts with the choice.
  useEffect(() => { if (new URLSearchParams(window.location.search).has('step')) window.history.replaceState(null, '', address()) }, [])
  const was = useRef(details)
  useEffect(() => { if (was.current !== details) { was.current = details; top.current?.focus({ preventScroll: true }); window.scrollTo({ top: 0 }) } }, [details])

  const gst = sel ? 2 * Math.round((sel.total * hours.gst.percent) / 2 / (100 + hours.gst.percent)) : 0
  const row = 'flex justify-between gap-4 border-t border-line py-2.5'
  return (
    <div ref={top} tabIndex={-1} className="outline-none">
      <PageHead crumbs={details ? [['Book a space', '/booking-space/'], ['Your details']] : [['Book a space']]} title={details ? 'Your details' : 'Book a space'} side={<Steps at={details ? 1 : 0} />} />
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0">
          {/* Kept on the page while details are filled in, so the choice stays and is still checked. */}
          <div hidden={details}><SpacePicker types={types} hours={hours} wish={wish} onChange={setSel} /></div>
          {details && <Card title="Who is booking?">
            {!me ? <><p className="mb-4 text-body">We send a code to your email. No password is needed, and members use the same steps.</p><EmailCode onDone={() => router.refresh()} /></>
              : <form className="space-y-4" noValidate onSubmit={e => {
                  e.preventDefault()
                  const f = new FormData(e.currentTarget)
                  start(async () => {
                    setError('')
                    const { label: _label, line: _line, total: _total, ...choice } = sel
                    const r = await holdBooking({ ...choice, name: String(f.get('name')), phone: String(f.get('phone')), notes: String(f.get('notes')) })
                    if (r.id) router.push(`/checkout/${r.id}/`); else setError(r.error!)
                  })
                }}>
                  <p className="flex items-center gap-2 text-body"><Icon name="mail" className="size-4.5" /><span className="min-w-0 wrap-anywhere">Signed in as {me.email}</span></p>
                  <div className="grid gap-4 sm:grid-cols-2"><Field label="Full name"><input name="name" autoComplete="name" defaultValue={me.name ?? ''} className={input} /></Field>
                    <Field label="Phone number"><input name="phone" type="tel" autoComplete="tel" defaultValue={me.phone ?? ''} className={input} /></Field></div>
                  <Field label="Notes (optional)"><textarea name="notes" rows={3} maxLength={1000} className={input} /></Field>
                  {error && <p role="alert" className="font-medium text-brand-dark">{error}</p>}
                  <button className={`${btn} min-h-12.5 w-full`} disabled={pending}>{pending ? 'Reserving…' : 'Continue to payment'}</button>
                </form>}
          </Card>}
        </div>

        <aside aria-label="Your booking" className="rounded-xl border border-line bg-white p-5 lg:sticky lg:top-24">
          {sel && <Image src={spaceImage(sel.type)} alt="" width={640} height={360} sizes="(max-width: 1024px) 100vw, 320px" className="mb-3.5 aspect-16/9 w-full rounded-lg object-cover" />}
          <h2 className="text-xl">{sel ? sel.label : 'Your booking'}</h2>
          <p className="mt-1 text-body">{sel ? when(sel) : types.length ? 'Choose a space and a time to see the price.' : ''}</p>
          {sel && <dl className="mt-3.5">
            <div className={row}><dt className="text-body">{sel.line}</dt><dd className="font-semibold">{money(hours.gst.included ? sel.total : sel.total - gst)}</dd></div>
            <div className={row}><dt className="text-body">{hours.gst.included ? `Includes GST ${hours.gst.percent}%` : `GST ${hours.gst.percent}%`}</dt><dd className="font-semibold">{money(gst)}</dd></div>
          </dl>}
          <p className={`${row} text-xl font-bold ${sel ? '' : 'mt-3.5'}`}><span>Total</span><span data-testid="total" aria-live="polite">{sel ? money(sel.total) : '–'}</span></p>
          {details ? <button type="button" className={`${btnQuiet} w-full`} onClick={() => window.history.back()}>Change space or time</button>
            : <button type="button" className={`${btn} min-h-12.5 w-full gap-2`} disabled={!sel} onClick={() => window.history.pushState(null, '', address('details'))}>Continue<Icon name="arrow-right" className="size-4.5" /></button>}
          <p className="mt-3.5 flex gap-2 text-sm text-body"><Icon name="shield-check" className="size-4.5" /><span>We hold your space for {hours.holdMinutes} minutes while you pay. Day passes and short bookings are non-refundable unless Worksmith agrees otherwise. You can ask to cancel from your account.</span></p>
        </aside>
      </div>
    </div>
  )
}
