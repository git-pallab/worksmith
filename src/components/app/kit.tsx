import Link from 'next/link'
import { words } from '@/lib/format'
import { Icon, type IconName } from '../icon'
import { Crumbs } from '../ui'
import { LinkHint } from './link-hint'

export const input = 'min-h-11 w-full rounded-lg border border-black/20 bg-white px-3 py-2 text-base text-ink disabled:opacity-50'
const button = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border px-4 py-2 text-[0.95rem] font-semibold whitespace-nowrap transition-colors disabled:opacity-50'
export const btn = `${button} border-brand bg-brand text-white hover:border-brand-dark hover:bg-brand-dark`
export const btnQuiet = `${button} border-black/20 bg-white hover:border-ink`
export const btnDark = `${button} border-ink bg-ink text-white hover:bg-black`
export const btnDanger = `${button} border-brand/35 bg-white text-brand-dark hover:border-brand hover:bg-tint`
export const textLink = 'py-0.5 font-semibold text-brand-dark underline underline-offset-2 hover:text-brand'

export const Field = ({ label, children, className = '' }: { label: string; children: React.ReactNode; className?: string }) => (
  <label className={`block text-sm font-semibold ${className}`}><span className="mb-1.5 block">{label}</span>{children}</label>
)

/** `flush` is for lists and tables that reach the edges of the card. */
export const Card = ({ title, action, flush, children, className = '' }: { title?: React.ReactNode; action?: React.ReactNode; flush?: boolean; children: React.ReactNode; className?: string }) => (
  <section className={`min-w-0 rounded-xl border border-line bg-white ${flush ? 'overflow-hidden' : 'p-5'} ${className}`}>
    {title && <div className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-2 ${flush ? 'px-5 py-4' : 'mb-3.5'}`}><h2 className="min-w-0 text-[1.0625rem]">{title}</h2>{action}</div>}{children}
  </section>
)

type Path = [label: string, href?: string][]
/** Heading of every staff page: the path to it, the name, one line of text and its buttons. */
export const PageTitle = ({ children, path = [], here, sub, action }: { children: React.ReactNode; path?: Path; here?: string; sub?: React.ReactNode; action?: React.ReactNode }) => (
  <div className="mb-5"><Crumbs home="/staff/" items={[...path, [here ?? String(children)]]} />
    <div className="mt-0.5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3"><div className="min-w-0"><h1 className="text-2xl font-bold tracking-[-0.01em] wrap-anywhere sm:text-[1.75rem]">{children}</h1>{sub && <p className="mt-1 text-body">{sub}</p>}</div>{action && <div className="flex flex-wrap items-center gap-2.5">{action}</div>}</div>
  </div>
)
/** The same for customers. On a phone it is a bar with a back arrow; on a computer it shows the path. */
export const AccountTitle = ({ children, back, here, sub, action }: { children: React.ReactNode; back?: [label: string, href: string]; here?: string; sub?: React.ReactNode; action?: React.ReactNode }) => (
  <div className="mb-4 sm:mb-6">
    <div className="hidden sm:block print:hidden"><Crumbs home="/account/" items={[...(back && back[1] !== '/account/' ? [back] : []), [here ?? String(children)]]} /></div>
    <div className="-mx-4 flex min-h-16 items-center gap-2 border-b border-line bg-white px-4 py-2.5 sm:mx-0 sm:mt-0.5 sm:min-h-0 sm:border-0 sm:bg-transparent sm:p-0">
      {back && <Link href={back[1]} aria-label={`Back to ${back[0]}`} className="-ml-2.5 grid size-11 shrink-0 place-items-center rounded-lg sm:hidden"><Icon name="arrow-left" /></Link>}
      <h1 className="min-w-0 flex-1 text-xl font-bold tracking-[-0.01em] wrap-anywhere sm:text-[1.75rem]">{children}</h1>{action}
    </div>
    {sub && <p className="mt-3 text-body sm:mt-1">{sub}</p>}
  </div>
)

export const Empty = ({ children, bare }: { children: React.ReactNode; bare?: boolean }) => <p className={`text-center text-body ${bare ? 'px-5 pt-2 pb-7' : 'rounded-xl border border-line bg-white px-5 py-8'}`}>{children}</p>

const tones = { green: 'bg-good-soft text-good', amber: 'bg-warn-soft text-warn', red: 'bg-tint text-brand-dark', grey: 'bg-[#efeeea] text-[#4b4946]', blue: 'bg-info-soft text-info', plum: 'bg-plum-soft text-plum' }
export type Tone = keyof typeof tones
export const Chip = ({ children, tone = 'grey', icon }: { children: React.ReactNode; tone?: Tone; icon?: IconName }) => <span className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[0.8125rem] leading-snug font-semibold whitespace-nowrap ${tones[tone]}`}>{icon && <Icon name={icon} className="size-3.5" />}{children}</span>

const tone: Record<string, Tone> = {
  confirmed: 'green', completed: 'green', approved: 'green', accepted: 'green', won: 'green', paid: 'green', active: 'green', due: 'blue', overdue: 'red', refund_due: 'amber', upcoming: 'blue',
  held: 'amber', open: 'amber', answered: 'blue', resolved: 'green', expected: 'blue', inside: 'green', going: 'green', visited: 'green', active_member: 'green', showing: 'green', on_the_website: 'green', scheduled: 'blue', pending: 'amber', requested: 'amber', unpaid: 'amber', sent: 'blue', new: 'blue', contacted: 'plum', tour_scheduled: 'plum', quote_sent: 'blue',
  cancelled: 'red', declined: 'red', lost: 'red', no_show: 'red',
}
const label: Record<string, string> = { held: 'Awaiting payment', quote_sent: 'Quote sent', no_show: 'No-show', refund_due: 'Refund due', credit_note: 'Credit note' }
export const Badge = ({ value }: { value: string }) => <Chip tone={tone[value]}>{label[value] ?? words(value)}</Chip>

/** A message that belongs to the page, such as something still to pay. */
export const Note = ({ children, tone = 'amber', icon = 'triangle-alert', action, className = '' }: { children: React.ReactNode; tone?: Tone; icon?: IconName; action?: React.ReactNode; className?: string }) => (
  <div className={`flex flex-wrap items-center gap-x-4 gap-y-2.5 rounded-xl px-4 py-3 text-[0.95rem] ${tones[tone]} ${className}`}><div className="flex min-w-0 flex-[1_1_16rem] items-start gap-2.5"><Icon name={icon} className="mt-0.5 size-5" /><div className="min-w-0">{children}</div></div>{action}</div>
)

export const Rows = ({ items, wide }: { items: [string, React.ReactNode][]; wide?: boolean }) => (
  <dl className={wide ? 'grid gap-x-8 sm:grid-cols-2' : ''}>{items.filter(([, v]) => v !== null && v !== undefined && v !== '' && v !== false).map(([k, v]) => <div key={k} className="flex justify-between gap-6 border-t border-line py-2.5 first:border-t-0 sm:[.grid>&:nth-child(2)]:border-t-0"><dt className="max-w-3/5 shrink-0 text-body">{k}</dt><dd className="min-w-0 text-right font-semibold break-words">{v}</dd></div>)}</dl>
)

export const Tabs = ({ items, current, label: name = 'Filter' }: { items: { href: string; label: string; key: string; count?: number }[]; current: string; label?: string }) => (
  <nav aria-label={name} className="mb-5 flex gap-1 overflow-x-auto border-b border-line">{items.map(t => <Link key={t.key} href={t.href} aria-current={t.key === current ? 'page' : undefined} className={`relative min-h-11 shrink-0 px-3.5 py-2.5 text-[0.95rem] font-semibold focus-visible:-outline-offset-3 ${t.key === current ? 'text-brand-dark shadow-[inset_0_-2px_0_#d50100]' : 'text-body hover:text-ink'}`}>{t.label}{t.count !== undefined && ` (${t.count})`}<LinkHint /></Link>)}</nav>
)
/** A few views of the same page, side by side. */
export const Views = ({ items, current, label: name }: { items: [key: string, label: string, href: string][]; current: string; label: string }) => (
  <nav aria-label={name} className="inline-flex gap-0.5 rounded-[10px] bg-[#ecebe7] p-[3px]">{items.map(([key, text, href]) => <Link key={key} href={href} scroll={false} aria-current={key === current ? 'page' : undefined} className={`relative grid min-h-9.5 place-items-center rounded-[7px] px-3.5 text-sm font-semibold ${key === current ? 'bg-white shadow-[0_1px_2px_rgb(0_0_0/0.12)]' : 'text-body hover:text-ink'}`}>{text}<LinkHint /></Link>)}</nav>
)

export const Avatar = ({ name, className = 'size-9 text-[0.8rem]' }: { name: string; className?: string }) => {
  const colours = [tones.blue, tones.plum, tones.green, tones.grey, tones.amber], n = [...name].reduce((s, c) => s + c.charCodeAt(0), 0)
  return <span aria-hidden="true" className={`grid shrink-0 place-items-center rounded-full font-bold ${colours[n % colours.length]} ${className}`}>{name.replace(/@.*/, '').split(/[\s._-]+/).map(w => [...w][0] ?? '').slice(0, 2).join('').toUpperCase()}</span>
}
/** A person or company with a line of detail. On phones the whole row can be pressed. */
export const Who = ({ name, sub, href, photo = true }: { name: string; sub?: React.ReactNode; href?: string; photo?: boolean }) => (
  <span className="flex min-w-0 items-center gap-3 md:[td_&]:min-w-44">{photo && <Avatar name={name} />}<span className="min-w-0">{href ? <Link href={href} className="inline-block py-0.5 font-semibold wrap-anywhere hover:text-brand-dark hover:underline max-md:[tr_&]:after:absolute max-md:[tr_&]:after:inset-0">{name}</Link> : <span className="font-semibold wrap-anywhere">{name}</span>}{sub && <span className="block text-sm font-normal wrap-anywhere text-body">{sub}</span>}</span></span>
)

/** `used` turns brown when everything is taken; `left` stays red, because a full bar is good news there. */
export const Bar = ({ used, left, of, label: name }: { used?: number; left?: number; of: number; label: string }) => <div role="img" aria-label={name} className="h-2 overflow-hidden rounded-sm bg-[#efeeea]"><div className={`h-full rounded-sm ${used !== undefined && used >= of ? 'bg-warn' : 'bg-brand'}`} style={{ width: `${of ? Math.min(100, ((used ?? left ?? 0) / of) * 100) : 0}%` }} /></div>

export const Stats = ({ items }: { items: [label: string, value: React.ReactNode, detail: string, href?: string][] }) => (
  <ul className="mb-5 grid grid-cols-2 overflow-hidden rounded-xl border border-line bg-white lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none">{items.map(([l, v, d, href]) => { const inner = <><span className="block text-[0.95rem] text-body">{l}</span><strong className="mt-0.5 block text-2xl leading-tight font-bold tabular-nums sm:text-[1.75rem]">{v}</strong><span className="mt-0.5 block text-sm text-body">{d}</span></>; return <li key={l} className="min-w-0 max-lg:last:odd:col-span-2">{href ? <Link href={href} className="block h-full px-4 py-4 hover:bg-mist focus-visible:-outline-offset-3 sm:px-5">{inner}</Link> : <div className="px-4 py-4 sm:px-5">{inner}</div>}</li> })}</ul>
)

/**
 * A table on a computer. On a phone every row becomes a block, with the first cell on top.
 * The roles keep it a table for screen readers there too.
 */
export const Table = ({ label: name, cols, rows }: { label: string; cols: [title: string, className?: string][]; rows: { key: string; cells: React.ReactNode[] }[] }) => (
  <div className="relative md:overflow-x-auto"><table role="table" aria-label={name} className="w-full text-left text-[0.95rem] max-md:block">
    <thead role="rowgroup" className="max-md:sr-only"><tr role="row">{cols.map(([t, c = ''], i) => <th key={i} role="columnheader" scope="col" className={`border-y border-line bg-mist px-3 py-2.5 text-[0.8125rem] font-semibold text-body first:pl-5 last:pr-5 ${c}`}>{t || <span className="sr-only">Actions</span>}</th>)}</tr></thead>
    <tbody role="rowgroup" className="max-md:block">{rows.map(r => <tr key={r.key} role="row" className="border-t border-line first:border-t-0 hover:bg-mist/60 max-md:relative max-md:flex max-md:flex-wrap max-md:items-center max-md:gap-x-3 max-md:gap-y-2 max-md:p-4">{r.cells.map((c, i) => <td key={i} role="cell" className={`align-middle max-md:empty:hidden max-md:first:w-full md:px-3 md:py-3 md:first:pl-5 md:last:pr-5 ${cols[i][1] ?? ''}`}>{c}</td>)}</tr>)}</tbody>
  </table></div>
)
/** Rows with an icon or a person, divided by lines, in one card. */
export const List = ({ children, className = '' }: { children: React.ReactNode; className?: string }) => <ul className={`divide-y divide-line overflow-hidden rounded-xl border border-line bg-white ${className}`}>{children}</ul>
export const ListLink = ({ href, icon, title, text, end }: { href: string; icon?: IconName; title: React.ReactNode; text?: React.ReactNode; end?: React.ReactNode }) => (
  <li><Link href={href} className="flex min-h-14 items-center gap-3 px-4 py-3 hover:bg-mist focus-visible:-outline-offset-3">{icon && <Icon name={icon} className="size-5.5 text-body" />}<span className="min-w-0 flex-1"><span className="block font-semibold wrap-anywhere">{title}</span>{text && <span className="block text-sm text-body">{text}</span>}</span>{end}<Icon name="chevron-right" className="size-4.5 text-body" /></Link></li>
)
export const H2 = ({ children, action, className = 'mt-7' }: { children: React.ReactNode; action?: React.ReactNode; className?: string }) => <div className={`mb-3 flex items-center justify-between gap-3 ${className}`}><h2 className="text-lg">{children}</h2>{action}</div>
