'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { staffBook } from '@/app/staff/actions'
import type { Hours, SpaceType } from '@/lib/catalog'
import { money } from '@/lib/format'
import { BillingFields } from './billing-fields'
import { btn, Field, input } from './kit'
import { SpacePicker, type Selection } from './space-picker'

export function StaffBooking({ types, hours }: { types: SpaceType[]; hours: Hours }) {
  const router = useRouter()
  const [sel, setSel] = useState<Selection | null>(null)
  const [error, setError] = useState('')
  const [pending, start] = useTransition()
  if (!types.length) return <p>All space types are switched off.</p>
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[1.6fr_1fr]">
      <div className="border border-black/10 bg-white p-5 sm:p-6"><SpacePicker types={types} hours={hours} onChange={setSel} /></div>
      <form className="space-y-4 border border-black/10 bg-white p-5 sm:p-6" noValidate onSubmit={e => {
        e.preventDefault()
        if (!sel) return
        const f = new FormData(e.currentTarget), v = (k: string) => String(f.get(k) ?? '')
        start(async () => {
          setError('')
          const { label: _label, total: _total, ...choice } = sel
          const r = await staffBook({ ...choice, name: v('name'), email: v('email'), phone: v('phone'), method: v('method'), notes: v('notes'), billing: { billing_name: v('billing_name'), gstin: v('gstin'), billing_address: v('billing_address') } })
          if (r.id) router.push(`/staff/bookings/${r.id}/`); else setError(r.error!)
        })
      }}>
        <p className="text-lg font-semibold">{sel ? `${sel.label}: ${money(sel.total)}` : 'Choose a free space'}</p>
        <Field label="Customer name"><input name="name" className={input} /></Field><Field label="Phone (optional)"><input name="phone" type="tel" className={input} /></Field><Field label="Email (optional)"><input name="email" type="email" className={input} /></Field>
        <Field label="Payment"><select name="method" className={input}><option value="unpaid">Not paid yet</option><option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option><option value="bank_transfer">Bank transfer</option><option value="membership">Included membership hours</option></select></Field>
        <details><summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold">Invoice to a business (GSTIN)</summary><div className="grid gap-3"><BillingFields /></div></details>
        <Field label="Notes (optional)"><textarea name="notes" rows={2} maxLength={1000} className={input} /></Field>
        {error && <p role="alert" className="text-sm font-medium text-brand">{error}</p>}
        <button className={`${btn} w-full`} disabled={!sel || pending}>{pending ? 'Booking…' : 'Confirm booking'}</button>
      </form>
    </div>
  )
}
