'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'
import { Icon, type IconName } from '../icon'
import { Avatar } from './kit'

const Logo = ({ href }: { href: string }) => (
  // eslint-disable-next-line @next/next/no-img-element
  <Link href={href} className="block w-fit py-1"><img src="/logo.svg" alt="Worksmith" width={176} height={31} className="h-auto w-37" /></Link>
)

const accountLinks: [href: string, label: string, icon: IconName][] = [['/account/', 'Home', 'house'], ['/booking-space/', 'Book', 'calendar-plus'], ['/account/pass/', 'Pass', 'qr-code'], ['/account/community/', 'Community', 'messages-square'], ['/account/more/', 'Account', 'user-round']]

export function AccountNav({ name, signOut }: { name: string; signOut: () => Promise<void> }) {
  const path = usePathname()
  // Every page that is not on the menu itself is opened from Account.
  const now = accountLinks.find(([href]) => href !== '/account/' && path.startsWith(href))?.[0] ?? (path === '/account/' ? path : '/account/more/')
  return (
    <>
      <header className="hidden border-b border-line bg-white sm:block print:hidden"><div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4"><Logo href="/" />
        <nav aria-label="Account" className="flex">{accountLinks.map(([href, label]) => <Link key={href} href={href} aria-current={now === href ? 'page' : undefined} className={`grid min-h-16 place-items-center px-3 text-[0.95rem] font-semibold focus-visible:-outline-offset-3 md:px-4 ${now === href ? 'text-brand-dark shadow-[inset_0_-2px_0_#d50100]' : 'text-body hover:text-ink'}`}>{label}</Link>)}</nav>
        <div className="flex items-center gap-3"><Avatar name={name} /><form action={signOut}><button className="min-h-11 text-sm font-semibold hover:text-brand-dark hover:underline">Sign out</button></form></div></div></header>
      <nav aria-label="Account" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] sm:hidden print:hidden">{accountLinks.map(([href, label, icon]) => <BottomLink key={href} href={href} label={label} icon={icon} on={now === href} />)}</nav>
    </>
  )
}

const bottom = 'grid min-h-16 content-center justify-items-center gap-1 px-0.5 text-[0.8125rem] font-semibold focus-visible:-outline-offset-3'
const BottomLink = ({ href, label, icon, on }: { href: string; label: string; icon: IconName; on: boolean }) => <Link href={href} aria-current={on ? 'page' : undefined} className={`${bottom} ${on ? 'text-brand-dark' : 'text-body'}`}><Icon name={icon} className="size-5.5" />{label}</Link>

export type StaffLink = { href: string; label: string; icon: IconName; count?: number; also?: string }
export type StaffGroup = { title?: string; links: StaffLink[] }
const isOn = (path: string, l: StaffLink) => (l.href === '/staff/' ? path === l.href : path.startsWith(l.href) || (!!l.also && path.startsWith(l.also)))

const Links = ({ groups, path }: { groups: StaffGroup[]; path: string }) => groups.map((g, i) => (
  <div key={i} className="mb-3">{g.title && <p className="px-3 pt-1.5 pb-1 text-[0.8125rem] font-semibold text-body">{g.title}</p>}
    <ul>{g.links.map(l => { const on = isOn(path, l); return <li key={l.href}><Link href={l.href} aria-current={on ? 'page' : undefined} className={`flex min-h-10.5 items-center gap-2.5 rounded-lg px-3 text-[0.95rem] font-semibold whitespace-nowrap focus-visible:-outline-offset-3 ${on ? 'bg-tint text-brand-dark' : 'hover:bg-mist'}`}><Icon name={l.icon} className={`size-5 ${on ? '' : 'text-body'}`} />{l.label}{!!l.count && <span className={`ml-auto rounded-md px-2 py-0.5 text-[0.8125rem] leading-snug ${on ? 'bg-white' : 'bg-[#efeeea]'}`}><span className="sr-only">, waiting: </span>{l.count}</span>}</Link></li> })}</ul>
  </div>
))

export function StaffShell({ groups, name, role, signOut, children }: { groups: StaffGroup[]; name: string; role: string; signOut: () => Promise<void>; children: React.ReactNode }) {
  const path = usePathname(), find = useRef<HTMLInputElement>(null), more = useRef<HTMLDialogElement>(null)
  useEffect(() => { more.current?.close() }, [path])
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && find.current?.offsetParent) { e.preventDefault(); find.current.select() } }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  const out = <form action={signOut}><button className="flex min-h-10.5 w-full items-center gap-2.5 rounded-lg px-3 text-[0.95rem] font-semibold hover:bg-mist focus-visible:-outline-offset-3"><Icon name="log-out" className="size-5 text-body" />Sign out</button></form>
  const link = (href: string) => groups.flatMap(g => g.links).find(l => l.href === href)!
  const tabs: StaffLink[] = [link('/staff/'), link('/staff/calendar/'), { href: '/staff/find/', label: 'Find', icon: 'scan-line' }, { ...link('/staff/floor/'), label: 'Floor' }], other = !tabs.some(l => isOn(path, l))
  return (
    <div className="min-h-svh bg-mist lg:flex print:bg-white">
      <a href="#main" className="sr-only z-50 rounded-lg bg-white px-4 py-3 font-semibold focus:not-sr-only focus:fixed! focus:top-3 focus:left-3">Skip to the page</a>
      <aside className="hidden border-r border-line bg-white lg:sticky lg:top-0 lg:flex lg:h-svh lg:w-62 lg:shrink-0 lg:flex-col print:hidden">
        <div className="px-6 py-4.5"><Logo href="/staff/" /></div>
        <nav aria-label="Staff" className="flex-1 overflow-y-auto px-3.5 pb-3"><Links groups={groups} path={path} /></nav>
        <div className="border-t border-line p-3.5">{out}</div>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex min-h-16 items-center justify-between gap-4 border-b border-line bg-white px-4 lg:min-h-17 lg:px-8 print:hidden">
          <div className="lg:hidden"><Logo href="/staff/" /></div>
          <form action="/staff/find/" role="search" className="relative hidden w-full max-w-115 lg:block">
            <button aria-label="Find" className="absolute top-0 left-0 grid size-11 place-items-center rounded-lg text-body"><Icon name="search" className="size-4.5" /></button>
            <input ref={find} name="q" aria-label="Scan a code, or type a name or booking number" aria-keyshortcuts="Control+K" placeholder="Search a name or booking, or scan a code" maxLength={300} autoComplete="off" className="min-h-11 w-full rounded-lg border border-line bg-mist pr-18 pl-11 text-[0.95rem] placeholder:text-body" />
            <kbd aria-hidden="true" className="absolute top-2.5 right-2.5 rounded-md border border-line bg-white px-1.5 py-0.5 font-sans text-xs font-semibold text-body">Ctrl K</kbd>
          </form>
          <div className="flex items-center gap-2.5"><Avatar name={name} /><p className="text-sm leading-snug max-sm:sr-only"><span className="block font-semibold">{name}</span><span className="text-body">{role}</span></p>
            <Link href="/staff/bookings/new/" aria-label="New booking" className="grid size-11 place-items-center rounded-lg bg-brand text-white hover:bg-brand-dark lg:hidden"><Icon name="plus" /></Link></div>
        </header>
        <main id="main" tabIndex={-1} className="mx-auto max-w-[1320px] px-4 pt-4 pb-28 outline-none sm:px-8 sm:pt-6 lg:pb-12 print:max-w-none print:p-0">{children}</main>
      </div>
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden print:hidden">{tabs.map(l => <BottomLink key={l.href} href={l.href} label={l.label} icon={l.icon} on={isOn(path, l)} />)}<button type="button" onClick={() => more.current?.showModal()} aria-haspopup="dialog" className={`${bottom} ${other ? 'text-brand-dark' : 'text-body'}`}><Icon name="menu" className="size-5.5" />More</button></nav>
      <dialog ref={more} aria-label="All pages" onClick={e => { if (e.target === e.currentTarget) e.currentTarget.close() }} className="fixed inset-x-0 top-auto bottom-0 m-0 max-h-[85svh] w-full max-w-none overflow-y-auto rounded-t-2xl bg-white backdrop:bg-black/45 lg:hidden">
        <div className="p-4"><div className="mb-2 flex items-center justify-between"><p className="px-3 text-lg font-semibold">{role}</p><button type="button" onClick={() => more.current?.close()} aria-label="Close" className="grid size-11 place-items-center rounded-lg hover:bg-mist"><Icon name="x" /></button></div>
          <nav aria-label="All pages" onClick={e => { if ((e.target as Element).closest('a')) more.current?.close() }}><Links groups={groups} path={path} /></nav><div className="border-t border-line pt-3">{out}</div></div>
      </dialog>
    </div>
  )
}
