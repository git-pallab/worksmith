'use client'

import Image from 'next/image'
import { useState } from 'react'

export function Slider({ images, label, sizes }: { images: string[]; label: string; sizes: string }) {
  const [i, setI] = useState(0)
  const arrow = 'absolute top-1/2 grid size-11 -translate-y-1/2 place-items-center bg-black/45 text-white hover:bg-brand'
  const step = (d: number) => setI((i + d + images.length) % images.length)
  return (
    <div className="relative h-64 overflow-hidden bg-field sm:h-96 lg:h-[34rem]">
      <Image key={images[i]} src={`/images/${images[i]}`} alt={images.length > 1 ? `${label}, photo ${i + 1} of ${images.length}` : label} fill sizes={sizes} className="object-cover" />
      {images.length > 1 && <>
        <button type="button" onClick={() => step(-1)} className={`${arrow} left-3`} aria-label={`Previous photo of ${label}`}>‹</button>
        <button type="button" onClick={() => step(1)} className={`${arrow} right-3`} aria-label={`Next photo of ${label}`}>›</button>
      </>}
    </div>
  )
}
