'use client'

import { useState, useTransition } from 'react'
import { requestCode, verifyCode } from '@/app/customer-actions'
import { btn, Field, input } from './kit'

export function EmailCode({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState<{ demoCode?: string } | null>(null)
  const [error, setError] = useState('')
  const [pending, start] = useTransition()

  const send = () => start(async () => { setError(''); const r = await requestCode(email); if (r.error) setError(r.error); else { setSent(r); setCode('') } })
  const verify = () => start(async () => { setError(''); const r = await verifyCode(email, code); if (r.error) setError(r.error); else onDone() })

  return (
    <form className="space-y-4" noValidate onSubmit={e => { e.preventDefault(); if (sent) verify(); else send() }}>
      <Field label="Email address"><input type="email" name="login-email" autoComplete="email" className={input} value={email} disabled={!!sent} onChange={e => setEmail(e.target.value)} /></Field>
      {sent && <>
        {sent.demoCode ? <p className="border-l-4 border-amber-500 bg-amber-50 p-3 text-sm">Demo mode: your code is <strong className="text-base tracking-widest" data-testid="demo-code">{sent.demoCode}</strong>. On the live site it is sent by email.</p>
          : <p className="text-sm text-body">We sent a code to {email}. It can take a minute to arrive.</p>}
        <Field label="Code"><input name="login-code" inputMode="numeric" autoComplete="one-time-code" maxLength={10} autoFocus className={`${input} text-xl tracking-widest`} value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} /></Field>
      </>}
      {error && <p role="alert" className="text-sm font-medium text-brand">{error}</p>}
      <div className="flex flex-wrap items-center gap-4"><button className={btn} disabled={pending}>{pending ? 'Please wait…' : sent ? 'Verify and continue' : 'Send code'}</button>
        {sent && <button type="button" className="min-h-11 text-sm font-semibold underline" onClick={() => { setSent(null); setError('') }}>Change email or resend</button>}</div>
    </form>
  )
}
