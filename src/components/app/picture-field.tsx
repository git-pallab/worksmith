'use client'

import { useRef, useState } from 'react'
import { btnQuiet, Field, input } from './kit'
import { sendPicture } from './upload'

export function PictureField({ value, alt }: { value: string | null; alt: string }) {
  const [url, setUrl] = useState(value), [busy, setBusy] = useState(false), [error, setError] = useState(''), hidden = useRef<HTMLInputElement>(null)
  async function choose(file?: File) {
    if (!file) return
    setBusy(true); setError('')
    const r = await sendPicture(file)
    setBusy(false)
    if ('error' in r) return setError(r.error)
    setUrl(r.url)
    hidden.current?.dispatchEvent(new Event('input', { bubbles: true }))
  }
  return (
    <div className="grid gap-3">
      <input ref={hidden} type="hidden" name="cover" value={url ?? ''} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {url ? <img src={url} alt="" className="aspect-3/2 w-full object-cover" /> : <p className="grid aspect-3/2 place-items-center border border-dashed border-black/20 text-sm text-body">No picture yet</p>}
      <label className={`${btnQuiet} cursor-pointer has-focus-visible:border-brand`}>{busy ? 'Uploading…' : url ? 'Change picture' : 'Choose a picture'}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} className="sr-only" onChange={e => { void choose(e.target.files?.[0]); e.target.value = '' }} /></label>
      {error && <p role="alert" className="text-sm font-medium text-brand">{error}</p>}
      <Field label="What the picture shows (for people who cannot see it)"><input name="cover_alt" maxLength={200} defaultValue={alt} className={input} /></Field>
    </div>
  )
}
