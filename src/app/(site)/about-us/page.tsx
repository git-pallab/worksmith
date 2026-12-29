import Image from 'next/image'
import { Button, Eyebrow, PageHero } from '@/components/ui'

export const metadata = { title: 'About Us', description: 'The story behind Worksmith, a coworking space in Gachibowli, Hyderabad, founded by IIM Calcutta alumni.', alternates: { canonical: '/about-us/' } }

export default function About() {
  return (
    <>
      <PageHero title="About" accent="Us" crumb="About Us" image="hero-2.jpg" />
      <section className="shell grid gap-12 py-16 lg:grid-cols-2 lg:gap-20 lg:py-28">
        <div><Eyebrow>Our Story</Eyebrow><h2 className="title">A New Perspective on the Way We Work</h2><div className="mt-6 space-y-4 leading-7 text-body"><p>Founded by a group of IIM Calcutta alumni, Worksmith was born from a simple idea: workspaces should inspire people, not just accommodate them.</p><p>We bring together the sophistication of luxury interiors and the functionality of modern office spaces to create an environment that feels anything but ordinary. With thoughtfully designed workspaces, contemporary amenities and spaces to connect and unwind, Worksmith makes every workday more comfortable, engaging and inspiring.</p></div></div>
        <Image src="/images/hero-1.jpg" alt="The Worksmith reception" width={1400} height={800} sizes="(max-width: 1024px) 100vw, 620px" className="h-full min-h-72 w-full object-cover" />
      </section>
      <section className="shell grid gap-6 lg:grid-cols-3">
        <div className="bg-brand p-8 text-white"><h2 className="text-2xl">Our Mission</h2><p className="mt-4 leading-7">To create premium, thoughtfully designed workspaces that empower individuals and businesses with the comfort, facilities and inspiration they need to thrive.</p></div>
        <div className="bg-night p-8 text-white"><h2 className="text-2xl">Our Vision</h2><p className="mt-4 leading-7 text-white/80">To redefine the modern workplace by making professional spaces more inspiring, welcoming and human, where productivity and well-being go hand in hand.</p></div>
        <div className="self-center lg:pl-6"><h2 className="text-2xl lg:text-3xl">Crafted for your Success.</h2><p className="my-5 leading-7 text-body">We believe the right environment can change the way people think, create and achieve. Worksmith combines luxury, functionality and modern amenities to make work feel less like a routine and more like an opportunity.</p><Button href="/book-a-tour/">Book a Tour</Button></div>
      </section>
    </>
  )
}
