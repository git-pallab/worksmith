'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const Logo = ({ href }: { href: string }) => (
  // eslint-disable-next-line @next/next/no-img-element
  <Link href={href}><img src="/logo.svg" alt="Worksmith" width={176} height={31} className="h-auto w-40" /></Link>
)
const accountLinks = [['/account/', 'Bookings'], ['/account/membership/', 'Membership'], ['/account/invoices/', 'Invoices'], ['/account/community/', 'Community'], ['/account/more/', 'More']]
// Pages reached from More.
const more = ['/account/more/', '/account/pass/', '/account/visitors/', '/account/support/', '/account/quotes/', '/account/profile/']

export function AccountNav({ signOut }: { signOut: () => Promise<void> }) {
  const path = usePathname()
  const on = (href: string) => href === '/account/' ? path === href || path.startsWith('/account/bookings') : href === '/account/more/' ? more.some(p => path.startsWith(p)) : path.startsWith(href)
  const links = accountLinks.map(([href, label]) => <Link key={href} href={href} aria-current={on(href) ? 'page' : undefined} className={`grid min-h-14 place-items-center px-1 text-center text-xs font-semibold sm:px-2 sm:text-sm ${on(href) ? 'text-brand sm:shadow-[inset_0_-3px_#d50100]' : 'text-ink hover:text-brand'}`}>{label}</Link>)
  return (
    <>
      <header className="border-b border-black/10 bg-white print:hidden"><div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-2"><Logo href="/" /><nav aria-label="Account" className="hidden gap-2 sm:flex">{links}</nav><form action={signOut}><button className="min-h-11 text-sm font-semibold hover:text-brand">Sign out</button></form></div></header>
      <nav aria-label="Account" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-black/10 bg-white pb-[env(safe-area-inset-bottom)] sm:hidden print:hidden">{links}</nav>
    </>
  )
}

export function StaffNav({ links, name, role, signOut }: { links: { href: string; label: string; count?: number }[]; name: string; role: string; signOut: () => Promise<void> }) {
  const path = usePathname()
  return (
    <aside className="bg-night text-white print:hidden lg:sticky lg:top-0 lg:flex lg:h-svh lg:w-60 lg:shrink-0 lg:flex-col lg:overflow-y-auto">
      <div className="flex items-center justify-between p-4 lg:block lg:p-6"><div className="bg-white p-2"><Logo href="/staff/" /></div><p className="text-right text-sm lg:mt-4 lg:text-left"><span className="block font-semibold">{role}</span><span className="text-white/70">{name}</span></p></div>
      <nav aria-label="Staff" className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-1 lg:flex-col">
        {links.map(l => { const on = l.href === '/staff/' ? path === l.href : path.startsWith(l.href); return <Link key={l.href} href={l.href} aria-current={on ? 'page' : undefined} className={`flex min-h-11 shrink-0 items-center justify-between gap-2 px-4 text-sm font-semibold ${on ? 'bg-brand' : 'hover:bg-white/10'}`}>{l.label}{!!l.count && <span className="rounded-full bg-white px-2 text-xs text-ink">{l.count}</span>}</Link> })}
        <form action={signOut} className="shrink-0 lg:mt-auto"><button className="min-h-11 px-4 text-sm font-semibold text-white/70 hover:text-white">Sign out</button></form>
      </nav>
    </aside>
  )
}
