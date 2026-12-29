import Image from 'next/image'
import { Icon } from '@/components/icon'
import { Button, PageHead } from '@/components/ui'

export const metadata = { title: 'About Us', description: 'The story behind Worksmith, a coworking space in Gachibowli, Hyderabad, founded by IIM Calcutta alumni.', alternates: { canonical: '/about-us/' } }

const h2 = 'text-[2rem] leading-[1.15] tracking-tight', text = 'text-[1.05rem] leading-relaxed text-body'

export default function About() {
  return (
    <>
      <div className="shell pb-16">
        <PageHead crumbs={[['About us']]} title="A new perspective on the way we work" text="Worksmith is a coworking space in Gachibowli, founded by a group of IIM Calcutta alumni." />
        <div className="relative mt-6 aspect-5/2 min-h-60 w-full overflow-hidden rounded-2xl"><Image src="/images/hero-2.jpg" alt="The Worksmith lobby with sofas and large windows" fill preload sizes="(max-width: 1320px) 100vw, 1280px" className="object-cover" /></div>
        <div className="mt-12 grid gap-6 lg:grid-cols-2 lg:gap-14"><h2 className={h2}>Workspaces should inspire people, not just accommodate them</h2><div className={`space-y-3.5 ${text}`}><p>We bring together the sophistication of luxury interiors and the functionality of modern office spaces to create an environment that feels anything but ordinary.</p><p>With thoughtfully designed workspaces, contemporary amenities and spaces to connect and unwind, Worksmith makes every workday more comfortable, engaging and inspiring.</p></div></div>
      </div>
      <section className="border-y border-line bg-mist py-16"><div className="shell grid gap-5 lg:grid-cols-2">
        {([['target', 'Our mission', 'To create premium, thoughtfully designed workspaces that empower individuals and businesses with the comfort, facilities and inspiration they need to thrive.'], ['eye', 'Our vision', 'To redefine the modern workplace by making professional spaces more inspiring, welcoming and human, where productivity and well-being go hand in hand.']] as const).map(([icon, t, d]) => <div key={t} className="rounded-xl border border-line bg-white p-7"><Icon name={icon} className="size-7 text-brand" /><h2 className="mt-3 text-2xl">{t}</h2><p className={`mt-2 ${text}`}>{d}</p></div>)}
      </div></section>
      <section className="shell grid items-center gap-8 py-16 lg:grid-cols-2 lg:gap-14 lg:pb-20">
        <div><h2 className={h2}>A better space to work and connect</h2>
          {([['armchair', 'Work flexibly', 'Choose from hot desks, dedicated desks, private offices and day passes.'], ['users-round', 'Meet and collaborate', 'Use professional meeting rooms, conference spaces and discussion areas.']] as const).map(([icon, t, d]) => <div key={t} className="mt-5.5 flex gap-3.5"><Icon name={icon} className="size-6.5 text-brand" /><div><h3 className="text-[1.19rem]">{t}</h3><p className="mt-0.5 text-body">{d}</p></div></div>)}
          <div className="mt-7 flex flex-wrap gap-2.5"><Button href="/book-a-tour/">Book a Tour</Button><Button href="/facilities/" look="line">See facilities</Button></div></div>
        <div className="relative aspect-5/4 overflow-hidden rounded-2xl"><Image src="/images/collaborate.webp" alt="Members working together at a long table" fill sizes="(max-width: 1024px) 100vw, 620px" className="object-cover" /></div>
      </section>
    </>
  )
}
