'use client'

import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { TOUR_EMAIL_KEY } from './lead-form'

export function TourStrip() {
  const router = useRouter()
  return (
    <section className="band relative isolate overflow-hidden bg-night px-5 py-16 text-center text-white sm:py-20">
      <Image src="/images/reception.webp" alt="" fill sizes="(max-width: 1376px) 100vw, 1376px" className="-z-10 object-cover opacity-45" />
      <h2 className="title mx-auto max-w-xl">Your New Workspace Starts Here</h2>
      <form action="/book-a-tour/" className="mx-auto mt-10 flex max-w-[630px] flex-col gap-2 bg-white p-2.5 sm:flex-row"
        // Carried in the browser rather than the address bar, so emails stay out of server logs.
        onSubmit={e => { e.preventDefault(); sessionStorage.setItem(TOUR_EMAIL_KEY, e.currentTarget.querySelector('input')!.value); router.push('/book-a-tour/') }}>
        <input type="email" required aria-label="Your email" placeholder="Your Email" autoComplete="email" className="min-h-14 min-w-0 flex-1 px-4 text-base text-ink placeholder:text-body" />
        <button className="min-h-14 bg-brand px-11 font-semibold hover:bg-brand-dark">Book a Tour</button>
      </form>
    </section>
  )
}
