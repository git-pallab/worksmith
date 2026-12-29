'use client'

import Image from 'next/image'
import { useState } from 'react'

const photos = [
  { src: '/images/hero-1.jpg', name: 'Reception', alt: 'The Worksmith reception with a marble desk and blue armchairs' },
  { src: '/images/hero-3.jpg', name: 'Lounge', alt: 'The lounge with curved blue sofas and city views' },
  { src: '/images/hero-2.jpg', name: 'Lobby', alt: 'The lobby with sofas on both sides and large windows' },
  { src: '/images/hero-4.webp', name: 'Café', alt: 'The café with long shared tables and a green wall' },
]

/** Large photo with the text on it. Visitors choose the photo; nothing moves by itself. */
export function Hero({ children }: { children: React.ReactNode }) {
  const [at, setAt] = useState(0)
  const [seen, setSeen] = useState([0]) // other photos load only when asked for
  return (
    <section aria-label="Welcome" className="relative flex min-h-[min(92svh,800px)] items-end bg-night lg:min-h-[800px]">
      <div className="absolute inset-0 overflow-hidden">
        {photos.map((p, i) => seen.includes(i) && <Image key={p.src} src={p.src} alt={i === at ? p.alt : ''} fill sizes="100vw" {...(i === 0 ? { preload: true, fetchPriority: 'high' as const } : { loading: 'eager' as const })} className={`object-cover transition-opacity duration-500 motion-reduce:transition-none ${i === at ? '' : 'opacity-0'}`} />)}
        <div className="absolute inset-0 bg-linear-to-t from-black/90 via-black/60 to-black/15 sm:bg-[linear-gradient(90deg,rgba(12,12,12,.86),rgba(12,12,12,.5)_48%,rgba(12,12,12,.05))]" />
      </div>
      <div className="shell relative flex flex-wrap items-end justify-between gap-7 pt-24 pb-28 text-white">
        <div className="min-w-0 flex-[1_1_520px]">{children}</div>
        <div role="group" aria-label="Choose a photo" className="flex gap-2.5">
          {photos.map((p, i) => (
            <button key={p.src} type="button" aria-label={`Show the ${p.name.toLowerCase()}`} aria-pressed={i === at} onClick={() => { setAt(i); setSeen(s => s.includes(i) ? s : [...s, i]) }}
              className={`relative h-14 w-19 overflow-hidden rounded-lg border-3 outline-white! sm:h-17 sm:w-24 ${i === at ? 'border-white' : 'border-white/25 hover:border-white/70'}`}><Image src={p.src} alt="" fill sizes="96px" className="object-cover" /></button>
          ))}
        </div>
      </div>
    </section>
  )
}
