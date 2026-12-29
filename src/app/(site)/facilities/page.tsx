import Image from 'next/image'
import { Amenities, Experience } from '@/components/sections'
import { Eyebrow, PageHero } from '@/components/ui'

export const metadata = { title: 'Facilities & Amenities', description: 'High-speed Wi-Fi, meeting rooms, phone booths, coffee bar, parking and more at Worksmith in Gachibowli.', alternates: { canonical: '/facilities/' } }

export default function Facilities() {
  return (
    <>
      <PageHero title="Facilities &" accent="Amenities" crumb="Facilities" image="lounge-pool.webp" />
      <section className="py-16 lg:py-28"><Amenities title="Facilities Designed Around Your Workday" tile="bg-mist" /></section>
      <Experience />
      <section className="shell grid gap-12 pt-16 lg:grid-cols-2 lg:gap-20 lg:pt-28">
        <div className="relative min-h-110"><Image src="/images/workday.webp" alt="Members working beside the window" fill sizes="(max-width: 1024px) 100vw, 620px" className="object-cover" /><div className="absolute bottom-0 left-0 w-11/12 bg-night p-8 text-white"><h2 className="text-2xl lg:text-3xl">A Better Space to Work, Connect &amp; Recharge.</h2><p className="mt-5 leading-7 text-body-dark">From focused work to refreshing breaks, discover facilities designed around the way you work.</p></div></div>
        <div className="self-center"><Eyebrow>The Worksmith Experience</Eyebrow><h2 className="title">Everything You Need for a Better Workday</h2>
          <div className="mt-8 grid gap-7 sm:grid-cols-3">{[['Stay Productive', 'High-speed Wi-Fi, power backup and printing facilities to support your everyday work.'], ['Connect & Collaborate', 'Meeting rooms and shared spaces for conversations, teamwork and new ideas.'], ['Take a Moment to Recharge', 'Enjoy tea and coffee, lounge areas and recreational spaces between tasks.']].map(([h, t]) => <div key={h} className="border-t-3 border-brand pt-4"><h3 className="text-xl">{h}</h3><p className="mt-2 text-sm leading-5 text-body">{t}</p></div>)}</div></div>
      </section>
    </>
  )
}
