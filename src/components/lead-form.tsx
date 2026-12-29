'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { startTransition, useActionState, useEffect, useId, useRef } from 'react'
import { submitLead } from '@/app/actions'
import { terms, todayInIndia, type LeadKind, type LeadState } from '@/lib/lead-schema'
import { spaces } from '@/lib/spaces'
import { Icon } from './icon'
import { Arrow, buttonClass } from './ui'

type Field = { name: string; label: string; type?: string; required?: boolean; wide?: boolean; hint?: string; options?: [string, string][]; autoComplete?: string }

const f = {
  name: { name: 'name', label: 'Full name', required: true, autoComplete: 'name' },
  email: { name: 'email', label: 'Email address', type: 'email', required: true, autoComplete: 'email' },
  phone: { name: 'phone', label: 'Phone number', type: 'tel', required: true, autoComplete: 'tel' },
  space: { name: 'space_type', label: 'Space', required: true, options: spaces.map(s => [s.slug, s.name]) },
  people: { name: 'team_size', label: 'Number of people', type: 'number', required: true },
  whatsapp: { name: 'whatsapp_ok', label: 'You may contact me on WhatsApp', type: 'checkbox', hint: 'Optional. You can stop this at any time.' },
} satisfies Record<string, Field>

const forms: Record<LeadKind, { fields: Field[]; button: string; done: string }> = {
  contact: {
    fields: [f.name, f.email, { ...f.phone, required: false }, { name: 'subject', label: 'Subject' }, { name: 'message', label: 'Message', type: 'textarea', required: true }],
    button: 'Send message', done: 'Our team will get back to you.',
  },
  quote: {
    fields: [f.space, f.people, { name: 'start_date', label: 'Start date', type: 'date' }, { name: 'term', label: 'How long?', options: terms.map(t => [t, t]) }, f.name, { name: 'company', label: 'Company', autoComplete: 'organization' }, f.email, f.phone, { name: 'message', label: 'Anything else?', type: 'textarea', hint: 'For example parking, storage or access at night.' }, f.whatsapp],
    button: 'Send my request', done: 'Our team will prepare your quote and contact you.',
  },
  tour: {
    fields: [{ name: 'tour_date', label: 'Date', type: 'date', required: true }, { name: 'tour_window', label: 'Time', required: true, options: [['morning', 'Morning (9 AM - 12 PM)'], ['afternoon', 'Afternoon (12 - 3 PM)'], ['evening', 'Evening (3 - 6 PM)']] }, f.name, f.email, { ...f.phone, wide: true }, { name: 'message', label: 'What would you like to see?', type: 'textarea' }, f.whatsapp],
    button: 'Request a tour', done: 'Our team will contact you to confirm the time of your visit.',
  },
}

/** `dark` is the black box on the homepage; the other pages use the light one. */
export function LeadForm({ kind, title, space, dark }: { kind: LeadKind; title?: string; space?: string; dark?: boolean }) {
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
  }, [kind])

  useEffect(() => {
    if (state.status === 'ok') done.current?.focus()
    if (state.fields) form.current?.querySelector<HTMLElement>('[aria-invalid=true]')?.focus()
  }, [state])

  const frame = `rounded-2xl p-5.5 sm:p-8.5 ${dark ? 'bg-night text-white' : 'border border-line bg-white'}`, soft = dark ? 'text-white/80' : 'text-body', bad = dark ? 'text-[#ff9c9a]' : 'text-brand-dark'
  if (state.status === 'ok') return (
    <div ref={done} tabIndex={-1} role="status" className={`${frame} outline-none`}>
      <span className="grid size-12 place-items-center rounded-full bg-green-700 text-white"><Icon name="check" className="size-6" /></span>
      <h2 className="mt-4 text-3xl">Thank you!</h2><p className={`mt-3 leading-7 ${soft}`}>We have received your request. {doneText}</p>
    </div>
  )

  const box = `w-full rounded-lg border px-3.5 py-2.5 text-base ${dark ? 'border-white/25 bg-field text-white scheme-dark aria-invalid:border-[#ff9c9a]' : 'border-black/25 bg-white aria-invalid:border-brand-dark'}`
  return (
    <form
      ref={form} action={submit} noValidate className={frame} aria-label={title ? undefined : button}
      // Submitting this way keeps what was typed when the server reports a mistake.
      onSubmit={e => { e.preventDefault(); const data = new FormData(e.currentTarget); startTransition(() => submit(data)) }}
    >
      {title && <h2 className="mb-6 text-[1.75rem] leading-tight">{title}</h2>}
      <input type="hidden" name="kind" value={kind} /><input type="hidden" name="source_page" value={path} />
      <div className="hidden" aria-hidden="true"><input name="leave_blank" tabIndex={-1} autoComplete="off" /></div>
      <div className="grid gap-x-4 gap-y-4.5 sm:grid-cols-2">
        {fields.map(({ name, label, type = 'text', required, wide, hint, options, autoComplete }) => {
          const error = state.fields?.[name], key = `${id}-${name}`
          const props = { id: key, name, required, 'aria-invalid': error ? true : undefined, 'aria-describedby': [error && `${key}-error`, hint && `${key}-hint`].filter(Boolean).join(' ') || undefined, className: `${box} min-h-11.5` }
          if (type === 'checkbox') return <label key={name} htmlFor={key} className="flex gap-3 sm:col-span-2"><input {...props} type="checkbox" className="mt-0.5 size-5 shrink-0 accent-brand" /><span>{label}<span id={`${key}-hint`} className={`block text-sm ${soft}`}>{hint}</span></span></label>
          return (
            <div key={name} className={wide || type === 'textarea' ? 'sm:col-span-2' : ''}>
              <label htmlFor={key} className="mb-1.5 block text-[0.95rem] font-semibold">{label}{!required && <span className={`font-normal ${soft}`}> (optional)</span>}</label>
              {options ? <select {...props} defaultValue={name === 'space_type' ? space ?? '' : ''}><option value="" disabled={required}>Please choose</option>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
                : type === 'textarea' ? <textarea {...props} rows={4} maxLength={4000} />
                : <input {...props} type={type} autoComplete={autoComplete} {...(type === 'number' ? { min: 1, max: 500, defaultValue: 1, inputMode: 'numeric' as const } : {})} />}
              {hint && <p id={`${key}-hint`} className={`mt-1.5 text-sm ${soft}`}>{hint}</p>}
              {error && <p id={`${key}-error`} className={`mt-1.5 flex gap-1.5 text-sm font-medium ${bad}`}><Icon name="circle-alert" className="mt-0.5 size-4" />{error}</p>}
            </div>
          )
        })}
      </div>
      {state.status === 'error' && <p role="alert" className={`mt-5 font-medium ${bad}`}>{state.message}</p>}
      <button disabled={pending} className={buttonClass('red', `mt-5.5 disabled:opacity-60 ${dark ? '' : 'w-full'}`)}>{pending ? 'Sending…' : button}<Arrow /></button>
      <p className={`mt-4 text-sm ${soft}`}>We use these details only to answer you. See our <Link href="/privacy-policy/" className="underline underline-offset-2">privacy policy</Link>.</p>
    </form>
  )
}
