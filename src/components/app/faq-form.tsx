'use client'

import { useRef, useState } from 'react'
import { saveFaqs } from '@/app/staff/content-actions'
import { ActionForm } from './form'
import { btn, btnQuiet, Field, input } from './kit'

type Row = { key: number; q: string; a: string }

export function FaqForm({ value, updated }: { value: { q: string; a: string }[]; updated: string }) {
  const [rows, setRows] = useState<Row[]>(() => value.map((r, key) => ({ key, ...r }))), next = useRef(value.length), hidden = useRef<HTMLInputElement>(null)
  const change = (r: Row[]) => { setRows(r); hidden.current?.dispatchEvent(new Event('input', { bubbles: true })) }
  const edit = (i: number, part: Partial<Row>) => setRows(rows.map((r, n) => (n === i ? { ...r, ...part } : r)))
  const move = (i: number, by: number) => { const r = [...rows]; [r[i], r[i + by]] = [r[i + by], r[i]]; change(r) }
  return (
    <ActionForm action={saveFaqs} guard className="grid max-w-3xl gap-4">
      <input type="hidden" name="updated_at" value={updated} /><input ref={hidden} type="hidden" name="faqs" value={JSON.stringify(rows.map(({ q, a }) => ({ q, a })))} readOnly />
      <ol className="grid gap-4">{rows.map((r, i) => <li key={r.key} className="grid gap-3 rounded-xl border border-line bg-white p-5">
        <Field label={`Question ${i + 1}`}><input maxLength={300} value={r.q} onChange={e => edit(i, { q: e.target.value })} className={input} /></Field><Field label="Answer"><textarea rows={3} maxLength={3000} value={r.a} onChange={e => edit(i, { a: e.target.value })} className={input} /></Field>
        <div className="flex flex-wrap gap-2"><button type="button" disabled={i === 0} onClick={() => move(i, -1)} className={btnQuiet}>Move up</button><button type="button" disabled={i === rows.length - 1} onClick={() => move(i, 1)} className={btnQuiet}>Move down</button><button type="button" onClick={() => change(rows.filter((_, n) => n !== i))} className={btnQuiet}>Remove</button></div></li>)}</ol>
      <div className="flex flex-wrap gap-3"><button type="button" onClick={() => change([...rows, { key: next.current++, q: '', a: '' }])} className={btnQuiet}>Add a question</button><button className={btn}>Save questions</button></div>
    </ActionForm>
  )
}
