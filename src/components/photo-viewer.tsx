'use client'

import Image from 'next/image'
import { useState } from 'react'
import { experiences } from '@/lib/site'
import { Icon } from './icon'

const all = experiences.flatMap((e, s) => e.images.map((image, n) => ({ s, n, image })))

/** One large photo at a time, with a button for each space. */
export function PhotoViewer() {
  const [at, setAt] = useState(0)
  const { s, n, image } = all[at], e = experiences[s]
  const step = (d: number) => setAt((at + d + all.length) % all.length)
  return (
    <>
      <div className="relative overflow-hidden rounded-2xl bg-night text-white">
        <div className="relative aspect-4/3 sm:aspect-2/1"><Image key={image} src={`/images/${image}`} alt={`${e.title} at Worksmith${e.images.length > 1 ? `, photo ${n + 1} of ${e.images.length}` : ''}`} fill preload={at === 0} loading={at ? 'eager' : undefined} sizes="(max-width: 1320px) 100vw, 1280px" className="object-cover" /></div>
        <div className="flex flex-wrap items-end justify-between gap-4 p-4.5 sm:absolute sm:inset-x-0 sm:bottom-0 sm:bg-linear-to-t sm:from-black/90 sm:from-35% sm:to-transparent sm:px-7 sm:pt-28 sm:pb-6.5">
          <div aria-live="polite" className="max-w-xl flex-[1_1_260px]"><h2 className="text-[1.75rem] font-bold">{e.title}</h2><p className="mt-1.5 text-[1.05rem] text-white/90">{e.text}</p></div>
          <div className="flex items-center gap-2.5"><span className="mr-1 text-[0.95rem] font-semibold">{at + 1} of {all.length}</span>
            {([[-1, 'arrow-left', 'Previous photo'], [1, 'arrow-right', 'Next photo']] as const).map(([d, icon, label]) => <button key={d} type="button" aria-label={label} onClick={() => step(d)} className="grid size-12 place-items-center rounded-lg bg-white text-ink hover:bg-mist"><Icon name={icon} className="size-5.5" /></button>)}</div>
        </div>
      </div>
      <div role="group" aria-label="Choose a space" className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-5">
        {experiences.map((x, i) => <button key={x.title} type="button" aria-pressed={i === s} onClick={() => setAt(all.findIndex(a => a.s === i))} className={`flex flex-col items-start gap-2 rounded-xl border-2 p-2 text-left text-[0.95rem] leading-snug font-semibold sm:flex-row sm:items-center sm:gap-3 ${i === s ? 'border-brand bg-tint' : 'border-line bg-white hover:border-black/40'}`}><Image src={`/images/${x.images[0]}`} alt="" width={152} height={112} sizes="152px" className="h-20 w-full rounded-md object-cover sm:h-14 sm:w-19" />{x.title}</button>)}
      </div>
    </>
  )
}
