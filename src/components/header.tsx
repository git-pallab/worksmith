'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState, useSyncExternalStore } from 'react'
import { nav } from '@/lib/site'
import { Icon } from './icon'
import { Button } from './ui'

// Pages are pre-built for everyone, so the browser itself checks whether someone is signed in.
const signedIn = () => /(^|; )sb-[^=]*auth-token/.test(document.cookie)
const never = () => () => {}

export function Header() {
  const path = usePathname()
  const account = useSyncExternalStore(never, signedIn, () => false) ? 'My account' : 'Sign in'
  const [openAt, setOpenAt] = useState<string | null>(null)
  const open = openAt === path // closes by itself after navigating
  const links = (cls: string, on: string) => nav.map(({ label, href, also = [] }) => {
    const active = [href, ...also].some(h => path.startsWith(h.slice(0, -1)))
    return <Link key={href} href={href} onClick={() => setOpenAt(null)} aria-current={active ? 'page' : undefined} className={`${cls} ${active ? on : 'hover:text-brand-dark'}`}>{label}</Link>
  })
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white" onKeyDown={e => { if (e.key === 'Escape' && open) { setOpenAt(null); document.getElementById('menu-button')?.focus() } }}>
      <div className="shell flex items-center gap-2 py-3.5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <Link href="/" className="shrink-0"><img src="/logo.svg" alt="Worksmith home" width={190} height={33} className="h-auto w-44 lg:w-47.5" /></Link>
        <nav aria-label="Main" className="ml-6 hidden gap-1 lg:flex">{links('rounded-lg px-3.5 py-2.5 font-medium', 'bg-tint text-brand-dark')}</nav>
        <div className="ml-auto hidden items-center gap-2 lg:flex"><Link href="/account/" className="flex min-h-11 items-center gap-2 rounded-lg px-3.5 font-semibold hover:bg-mist"><Icon name="user-round" className="size-4.5" />{account}</Link><Button href="/booking-space/" className="min-h-11.5!">Book a space</Button></div>
        <button id="menu-button" type="button" onClick={() => setOpenAt(open ? null : path)} aria-expanded={open} aria-controls="mobile-menu" className="ml-auto grid size-12 place-items-center rounded-lg bg-brand text-white lg:hidden">
          <span className="sr-only">{open ? 'Close menu' : 'Open menu'}</span><Icon name={open ? 'x' : 'menu'} className="size-6" />
        </button>
      </div>
      {open && <nav id="mobile-menu" aria-label="Mobile" className="absolute inset-x-0 top-full max-h-[calc(100dvh-5rem)] overflow-y-auto bg-white px-5 pt-2 pb-6 shadow-xl lg:hidden">
        <div className="flex flex-col">{links('border-b border-line py-3.5 font-semibold', 'text-brand-dark')}<Link href="/account/" onClick={() => setOpenAt(null)} className="py-4 font-semibold">{account}</Link></div>
        <div className="grid gap-3" onClick={() => setOpenAt(null)}><Button href="/booking-space/">Book a space</Button><Button href="/book-a-tour/" look="line">Book a Tour</Button></div>
      </nav>}
    </header>
  )
}
