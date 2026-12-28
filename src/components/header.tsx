'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { nav } from '@/lib/site'
import { Button } from './ui'

export function Header() {
  const path = usePathname()
  const [openAt, setOpenAt] = useState<string | null>(null)
  const open = openAt === path // closes by itself after navigating
  const links = nav.map(([label, href]) => {
    const active = href === '/' ? path === '/' : path.startsWith(href.slice(0, -1))
    return <Link key={href} href={href} onClick={() => setOpenAt(null)} aria-current={active ? 'page' : undefined} className={`py-3 font-semibold hover:text-brand ${active ? 'text-brand' : ''}`}>{label}</Link>
  })
  return (
    <header className="sticky top-0 z-40 bg-white">
      <div className="shell flex items-center justify-between gap-6 py-4 lg:py-6">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <Link href="/"><img src="/logo.svg" alt="Worksmith, Crafted For Your Success" width={288} height={50} className="h-auto w-44 lg:w-72" /></Link>
        <nav aria-label="Main" className="hidden gap-7 lg:flex xl:gap-10">{links}</nav>
        <div className="hidden items-center gap-6 lg:flex"><Link href="/account/" className="font-semibold hover:text-brand">My Account</Link><Button href="/booking-space/">Book Space</Button></div>
        <button type="button" onClick={() => setOpenAt(open ? null : path)} aria-expanded={open} aria-controls="mobile-menu" className="grid size-12 place-items-center bg-brand text-white lg:hidden">
          <span className="sr-only">{open ? 'Close menu' : 'Open menu'}</span>
          <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d={open ? 'M5 5l14 14M19 5 5 19' : 'M4 7h16M4 12h16M4 17h16'} /></svg>
        </button>
      </div>
      {open && <nav id="mobile-menu" aria-label="Mobile" className="shell flex flex-col border-t border-black/10 pb-6 lg:hidden">{links}<div className="mt-3 grid gap-3" onClick={() => setOpenAt(null)}><Button href="/booking-space/">Book Space</Button><Button href="/book-a-tour/" className="bg-night!">Book a Tour</Button><Link href="/account/" className="border border-black/20 py-4 text-center font-semibold">My Account</Link></div></nav>}
    </header>
  )
}
