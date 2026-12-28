'use client'

import { usePathname } from 'next/navigation'
import { startTransition, useActionState, useEffect, useId, useRef } from 'react'
import { submitLead } from '@/app/actions'
import { todayInIndia, type LeadKind, type LeadState } from '@/lib/lead-schema'
import { spaces } from '@/lib/spaces'

type Field = { name: string; label: string; type?: string; required?: boolean; wide?: boolean; options?: [string, string][]; autoComplete?: string }

const f = {
  name: { name: 'name', label: 'Full Name', required: true, autoComplete: 'name' },
  email: { name: 'email', label: 'Email Address', type: 'email', required: true, autoComplete: 'email' },
  phone: { name: 'phone', label: 'Phone Number', type: 'tel', required: true, autoComplete: 'tel' },
  space: { name: 'space_type', label: 'Space', required: true, options: spaces.map(s => [s.slug, s.name]) },
  people: { name: 'team_size', label: 'Number of People', type: 'number', required: true },
} satisfies Record<string, Field>

const forms: Record<LeadKind, { fields: Field[]; button: string; done: string }> = {
  contact: {
    fields: [f.name, f.email, { ...f.phone, required: false }, { name: 'subject', label: 'Subject' }, { name: 'message', label: 'Message', type: 'textarea', required: true }],
    button: 'Send Message', done: 'Our team will get back to you.',
  },
  quote: {
    fields: [f.name, f.email, f.phone, { name: 'company', label: 'Company', autoComplete: 'organization' }, f.space, f.people, { name: 'start_date', label: 'Preferred Start Date', type: 'date', wide: true }, { name: 'message', label: 'Anything Else We Should Know?', type: 'textarea' }],
    button: 'Request Quote', done: 'Our team will prepare your quote and contact you.',
  },
  booking: {
    fields: [f.name, f.email, f.phone, { name: 'start_date', label: 'Date', type: 'date', required: true }, f.space, f.people, { name: 'message', label: 'Preferred Time and Other Requests', type: 'textarea' }],
    button: 'Request Booking', done: 'This is a request, not a confirmed booking yet. Our team will check availability and contact you.',
  },
  tour: {
    fields: [f.name, f.email, { ...f.phone, wide: true }, { name: 'tour_date', label: 'Preferred Date', type: 'date', required: true }, { name: 'tour_window', label: 'Preferred Time', required: true, options: [['morning', 'Morning (9 AM - 12 PM)'], ['afternoon', 'Afternoon (12 - 3 PM)'], ['evening', 'Evening (3 - 6 PM)']] }, { name: 'message', label: 'What Would You Like to See?', type: 'textarea' }],
    button: 'Request Tour', done: 'Our team will contact you to confirm the time of your visit.',
  },
}

export const TOUR_EMAIL_KEY = 'worksmith-tour-email'

export function LeadForm({ kind, title, space }: { kind: LeadKind; title: string; space?: string }) {
  const [state, submit, pending] = useActionState<LeadState, FormData>(submitLead, { status: 'idle' })
  const form = useRef<HTMLFormElement>(null)
  const done = useRef<HTMLDivElement>(null)
  const path = usePathname()
  const id = useId()
  const { fields, button, done: doneText } = forms[kind]

  useEffect(() => {
    if (!form.current) return
    // Set in the browser: pages are pre-built, so a server-side "today" would go stale.
    for (const el of form.current.querySelectorAll<HTMLInputElement>('input[type=date]')) el.min = todayInIndia()
    const email = kind === 'tour' && sessionStorage.getItem(TOUR_EMAIL_KEY)
    if (email) { (form.current.elements.namedItem('email') as HTMLInputElement).value = email; sessionStorage.removeItem(TOUR_EMAIL_KEY) }
  }, [kind])

  useEffect(() => {
    if (state.status === 'ok') done.current?.focus()
    if (state.fields) form.current?.querySelector<HTMLElement>('[aria-invalid=true]')?.focus()
  }, [state])

  if (state.status === 'ok') return (
    <div ref={done} tabIndex={-1} role="status" className="bg-night p-6 text-white outline-none sm:p-12">
      <h2 className="text-3xl">Thank you!</h2><p className="mt-4 leading-7 text-white/80">We have received your request. {doneText}</p>
    </div>
  )

  const box = 'w-full border border-transparent bg-field px-5 py-4 text-base text-white scheme-dark aria-invalid:border-[#ff8a88]'
  return (
    <form
      ref={form} action={submit} noValidate className="bg-night p-6 text-white sm:p-12"
      // Submitting this way keeps what was typed when the server reports a mistake.
      onSubmit={e => { e.preventDefault(); const data = new FormData(e.currentTarget); startTransition(() => submit(data)) }}
    >
      <h2 className="mb-8 max-w-md text-2xl sm:text-3xl">{title}</h2>
      <input type="hidden" name="kind" value={kind} /><input type="hidden" name="source_page" value={path} />
      <div className="hidden" aria-hidden="true"><input name="leave_blank" tabIndex={-1} autoComplete="off" /></div>
      <div className="grid gap-5 sm:grid-cols-2">
        {fields.map(({ name, label, type = 'text', required, wide, options, autoComplete }) => {
          const error = state.fields?.[name]
          const props = { id: `${id}-${name}`, name, required, 'aria-invalid': error ? true : undefined, 'aria-describedby': error ? `${id}-${name}-error` : undefined, className: box }
          return (
            <div key={name} className={wide || type === 'textarea' ? 'sm:col-span-2' : ''}>
              <label htmlFor={props.id} className="mb-2 block text-sm text-white/80">{label}{!required && ' (optional)'}</label>
              {options ? <select {...props} defaultValue={name === 'space_type' ? space ?? '' : ''}><option value="" disabled>Please choose</option>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
                : type === 'textarea' ? <textarea {...props} rows={5} maxLength={4000} />
                : <input {...props} type={type} autoComplete={autoComplete} {...(type === 'number' ? { min: 1, max: 500, defaultValue: 1, inputMode: 'numeric' as const } : {})} />}
              {error && <p id={`${id}-${name}-error`} className="mt-1.5 text-sm text-[#ff8a88]">{error}</p>}
            </div>
          )
        })}
      </div>
      {state.status === 'error' && <p role="alert" className="mt-5 text-[#ff8a88]">{state.message}</p>}
      <button disabled={pending} className="mt-6 min-h-14 bg-brand px-9 font-semibold hover:bg-brand-dark disabled:opacity-60">{pending ? 'Sending…' : button}</button>
    </form>
  )
}
