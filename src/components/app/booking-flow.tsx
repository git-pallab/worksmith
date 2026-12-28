'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { holdBooking } from '@/app/customer-actions'
import type { Hours, SpaceType } from '@/lib/catalog'
import { money } from '@/lib/format'
import { EmailCode } from './email-code'
import { btn, Field, input } from './kit'
import { SpacePicker, type Selection } from './space-picker'

export function BookingFlow({ types, hours, initial, me }: { types: SpaceType[]; hours: Hours; initial?: string; me: { email: string; name: string | null; phone: string | null } | null }) {
  const router = useRouter()
  const [sel, setSel] = useState<Selection | null>(null)
  const [error, setError] = useState('')
  const [pending, start] = useTransition()

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1.6fr_1fr]">
      <div className="border border-black/10 bg-mist p-5 sm:p-8"><SpacePicker types={types} hours={hours} initial={initial} onChange={setSel} /></div>
      <div className="bg-white p-5 shadow-lg sm:p-8 lg:sticky lg:top-32">
        <h2 className="text-2xl">Your booking</h2>
        <p className="mt-3 text-body">{sel ? `${types.find(t => t.slug === sel.type)!.name}: ${sel.label}` : 'Choose a free space to continue.'}</p>
        <p className="my-3 text-3xl font-bold" data-testid="total">{sel ? money(sel.total) : '–'}</p>
        {!me ? <><p className="mb-4 border-t border-black/10 pt-4 font-semibold">Verify your email to book</p><EmailCode onDone={() => router.refresh()} /></>
          : <form className="space-y-4 border-t border-black/10 pt-4" noValidate onSubmit={e => {
              e.preventDefault()
              if (!sel) return
              const f = new FormData(e.currentTarget)
              start(async () => {
                setError('')
                const { label: _label, total: _total, ...choice } = sel
                const r = await holdBooking({ ...choice, name: String(f.get('name')), phone: String(f.get('phone')), notes: String(f.get('notes')) })
                if (r.id) router.push(`/checkout/${r.id}/`); else setError(r.error!)
              })
            }}>
              <p className="text-sm text-body">Signed in as {me.email}</p>
              <Field label="Full name"><input name="name" autoComplete="name" defaultValue={me.name ?? ''} className={input} /></Field>
              <Field label="Phone number"><input name="phone" type="tel" autoComplete="tel" defaultValue={me.phone ?? ''} className={input} /></Field>
              <Field label="Notes (optional)"><textarea name="notes" rows={2} maxLength={1000} className={input} /></Field>
              {error && <p role="alert" className="text-sm font-medium text-brand">{error}</p>}
              <button className={`${btn} w-full`} disabled={!sel || pending}>{pending ? 'Reserving…' : 'Continue to payment'}</button>
            </form>}
        <p className="mt-4 text-xs leading-5 text-body">Day passes and short bookings are non-refundable unless Worksmith agrees otherwise. You can send a cancellation request from your account.</p>
      </div>
    </div>
  )
}
