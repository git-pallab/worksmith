'use client'

import { startTransition, useActionState } from 'react'
import type { Result } from '@/lib/result'

type Action = (prev: Result, form: FormData) => Promise<Result>

/** A form that keeps what was typed and shows the server's answer. */
export function ActionForm({ action, children, className = '', confirm }: { action: Action; children: React.ReactNode; className?: string; confirm?: string }) {
  const [state, submit, pending] = useActionState(action, null)
  return (
    <form action={submit} className={className}
      onSubmit={e => {
        e.preventDefault()
        if (confirm && !window.confirm(confirm)) return
        const data = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter)
        startTransition(() => submit(data))
      }}>
      <fieldset disabled={pending} className="contents">{children}</fieldset>
      {state?.error && <p role="alert" className="col-span-full mt-2 text-sm font-medium text-brand">{state.error}</p>}
      {state?.ok && <p role="status" className="col-span-full mt-2 text-sm font-medium text-green-700">{state.ok}</p>}
    </form>
  )
}
