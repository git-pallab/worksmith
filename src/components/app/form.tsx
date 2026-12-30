'use client'

import { startTransition, useActionState, useEffect, useRef } from 'react'
import type { Result } from '@/lib/result'

type Action = (prev: Result, form: FormData) => Promise<Result>

/** A form that keeps what was typed and shows the server's answer. With `guard`, leaving with unsaved changes asks first. */
export function ActionForm({ action, children, className = '', confirm, guard = false }: { action: Action; children: React.ReactNode; className?: string; confirm?: string; guard?: boolean }) {
  const [state, submit, pending] = useActionState(action, null)
  const unsaved = useRef(false)
  useEffect(() => { if (state?.ok) unsaved.current = false }, [state])
  useEffect(() => {
    if (!guard) return
    const closing = (e: BeforeUnloadEvent) => { if (unsaved.current) e.preventDefault() }
    const leaving = (e: MouseEvent) => {
      const link = (e.target as Element).closest?.('a[href]')
      if (!unsaved.current || !link || link.getAttribute('target') || e.ctrlKey || e.metaKey) return
      if (window.confirm('Leave without saving your changes?')) unsaved.current = false
      else { e.preventDefault(); e.stopPropagation() }
    }
    window.addEventListener('beforeunload', closing)
    document.addEventListener('click', leaving, true)
    return () => { window.removeEventListener('beforeunload', closing); document.removeEventListener('click', leaving, true) }
  }, [guard])
  const place = guard ? 'sticky bottom-20 z-20 rounded-lg border border-line bg-white p-3 shadow-lg lg:bottom-3 ' : ''
  return (
    <form action={submit} className={className} onInput={() => { unsaved.current = true }}
      onSubmit={e => {
        e.preventDefault()
        const submitter = (e.nativeEvent as SubmitEvent).submitter, ask = submitter?.dataset.confirm ?? confirm
        if (ask && !window.confirm(ask)) return
        const data = new FormData(e.currentTarget, submitter)
        startTransition(() => submit(data))
      }}>
      <fieldset disabled={pending} inert={guard && pending} className="contents">{children}</fieldset>
      {state?.error && <p role="alert" className={`${place}col-span-full mt-2 text-sm font-semibold text-brand-dark`}>{state.error}</p>}
      {state?.ok && <p role="status" className={`${place}col-span-full mt-2 text-sm font-semibold text-good`}>{state.ok}</p>}
    </form>
  )
}
