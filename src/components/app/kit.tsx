import Link from 'next/link'
import { words } from '@/lib/format'

export const input = 'min-h-11 w-full rounded-lg border border-black/20 bg-white px-3 py-2 text-base text-ink disabled:opacity-50'
export const btn = 'inline-flex min-h-11 items-center justify-center rounded-lg bg-brand px-5 py-2 font-semibold text-white hover:bg-brand-dark disabled:opacity-50'
export const btnQuiet = 'inline-flex min-h-11 items-center justify-center rounded-lg border border-black/20 bg-white px-5 py-2 font-semibold hover:border-brand hover:text-brand disabled:opacity-50'

export const Field = ({ label, children, className = '' }: { label: string; children: React.ReactNode; className?: string }) => (
  <label className={`block text-sm font-medium ${className}`}><span className="mb-1.5 block">{label}</span>{children}</label>
)
export const Card = ({ title, children, className = '' }: { title?: React.ReactNode; children: React.ReactNode; className?: string }) => (
  <section className={`rounded-xl border border-line bg-white p-5 sm:p-6 ${className}`}>{title && <h2 className="mb-4 text-lg">{title}</h2>}{children}</section>
)
export const PageTitle = ({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) => (
  <div className="mb-6 flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl lg:text-3xl">{children}</h1>{action}</div>
)
export const Empty = ({ children }: { children: React.ReactNode }) => <p className="rounded-xl border border-dashed border-black/20 bg-white p-8 text-center text-body">{children}</p>

const tones: Record<string, string> = {
  green: 'bg-green-100 text-green-900', amber: 'bg-amber-100 text-amber-900', red: 'bg-red-100 text-red-900', grey: 'bg-black/10 text-ink', blue: 'bg-blue-100 text-blue-900',
}
const tone: Record<string, string> = {
  confirmed: 'green', completed: 'green', approved: 'green', accepted: 'green', won: 'green', paid: 'green', active: 'green', due: 'blue', overdue: 'red', refund_due: 'amber', upcoming: 'blue',
  held: 'amber', open: 'amber', answered: 'blue', resolved: 'green', expected: 'blue', inside: 'green', going: 'green', visited: 'green', active_member: 'green', showing: 'green', on_the_website: 'green', scheduled: 'blue', pending: 'amber', requested: 'amber', unpaid: 'amber', sent: 'blue', new: 'blue', contacted: 'blue', tour_scheduled: 'blue', quote_sent: 'blue',
  cancelled: 'red', declined: 'red', lost: 'red', no_show: 'red',
}
const label: Record<string, string> = { held: 'Awaiting payment', quote_sent: 'Quote sent', no_show: 'No-show', refund_due: 'Refund due', credit_note: 'Credit note' }
export const Badge = ({ value }: { value: string }) => <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${tones[tone[value] ?? 'grey']}`}>{label[value] ?? words(value)}</span>

export const Rows = ({ items }: { items: [string, React.ReactNode][] }) => (
  <dl className="divide-y divide-black/10">{items.filter(([, v]) => v !== null && v !== undefined && v !== '').map(([k, v]) => <div key={k} className="flex justify-between gap-6 py-2.5"><dt className="max-w-3/5 shrink-0 text-body">{k}</dt><dd className="text-right font-medium break-words">{v}</dd></div>)}</dl>
)
export const Tabs = ({ items, current }: { items: { href: string; label: string; key: string; count?: number }[]; current: string }) => (
  <nav aria-label="Filter" className="-mx-1 mb-5 flex gap-2 overflow-x-auto px-1 pb-1">{items.map(t => <Link key={t.key} href={t.href} aria-current={t.key === current ? 'page' : undefined} className={`min-h-11 shrink-0 rounded-lg border px-4 py-2.5 text-sm font-semibold ${t.key === current ? 'border-night bg-night text-white' : 'border-black/15 bg-white hover:border-brand'}`}>{t.label}{t.count !== undefined && ` (${t.count})`}</Link>)}</nav>
)
