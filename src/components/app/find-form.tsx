import { Icon } from '../icon'
import { btn, input } from './kit'

export const FindForm = ({ q = '', focus = false }: { q?: string; focus?: boolean }) => (
  <form action="/staff/find/" role="search" className="mb-6 flex max-w-2xl gap-2"><span className="relative flex-1"><Icon name="search" className="pointer-events-none absolute top-3.5 left-3.5 size-5 text-body" /><input name="q" defaultValue={q} autoFocus={focus} aria-label="Scan a code, or type a name or booking number" placeholder="Name, phone, email or booking number" maxLength={300} autoComplete="off" className={`${input} min-h-12! pl-11!`} /></span><button className={btn}>Find</button></form>
)
