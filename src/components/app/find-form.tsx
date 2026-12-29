import { btn, input } from './kit'

export const FindForm = ({ q = '', focus = false }: { q?: string; focus?: boolean }) => (
  <form action="/staff/find/" role="search" className="mb-6 flex gap-2"><input name="q" defaultValue={q} autoFocus={focus} aria-label="Scan a code, or type a name or booking number" placeholder="Scan a code, or type a name or booking number" maxLength={300} autoComplete="off" className={input} /><button className={btn}>Find</button></form>
)
