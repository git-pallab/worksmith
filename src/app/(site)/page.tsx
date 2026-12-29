import Image from 'next/image'
import { Amenities, Contact, Experience, Faq, Plans, Posts, SpaceGrid } from '@/components/sections'
import { TourStrip } from '@/components/tour-strip'
import { Button, Eyebrow } from '@/components/ui'
import { JsonLd } from '@/components/json-ld'
import { getContact, getPosts, socials } from '@/lib/content'
import { siteUrl } from '@/lib/site'

// Edits show at once; this catches scheduled blog posts.
export const revalidate = 600
export const metadata = { alternates: { canonical: '/' } }

const features = [['w-network', 'Flexible Workspaces.', 'bg-brand'], ['w-community', 'Supportive Community.', 'bg-night'], ['w-meeting', 'Modern Amenities.', 'bg-night']]
const nearby = [['Gachibowli', 'Prime IT & Business Hub'], ['~800 m', 'Raidurg Metro'], ['~2 km', 'DLF Cyber City'], ['~5-10 mins', 'Outer Ring Road'], ['~10 mins', 'HITECH City'], ['~30-40 mins', 'Hyderabad Airport']]

export default async function Home() {
  const [posts, c] = await Promise.all([getPosts(3), getContact()])
  return (
    <>
      <JsonLd data={{ '@type': 'LocalBusiness', name: 'Worksmith', url: siteUrl, image: `${siteUrl}/images/hero-1.jpg`, logo: `${siteUrl}/logo.svg`, telephone: c.phone, email: c.email, address: c.address, sameAs: socials.map(([k]) => c[k]).filter(Boolean) }} />
      <section aria-label="Photos of Worksmith" className="relative h-[60svh] overflow-hidden bg-night lg:h-[calc(100svh-7rem)]">
        {['hero-1.jpg', 'hero-2.jpg', 'hero-3.jpg', 'hero-4.webp'].map((src, i) => <Image key={src} src={`/images/${src}`} alt="" fill preload={i === 0} sizes="100vw" className="slide object-cover" style={{ animationDelay: `${i * 5}s` }} />)}
      </section>

      <section className="shell py-16 lg:py-28">
        <div className="grid items-start gap-10 lg:grid-cols-2 lg:gap-20">
          <div><Eyebrow>Coworking Space In Gachibowli</Eyebrow><h1 className="title">Redefining How You Work &amp; Connect</h1><p className="mt-6 leading-7 text-body">Worksmith is a modern coworking space designed for professionals, entrepreneurs and growing teams. With flexible workspaces, contemporary interiors and thoughtfully designed amenities, we bring together the comfort, convenience and collaborative environment you need to work productively, connect with others and grow your business.</p></div>
          <Image src="/images/community.webp" alt="Members working and talking in the Worksmith café" width={1230} height={576} sizes="(max-width: 1024px) 100vw, 620px" className="aspect-[2.13] w-full object-cover" />
        </div>
        <div className="mt-14 grid gap-6 lg:mt-20 lg:grid-cols-[repeat(3,230px)_1fr]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {features.map(([icon, text, bg], i) => <div key={icon} className={`flex min-h-48 flex-col justify-between p-6 text-white lg:min-h-60 ${bg}`}><div className="flex justify-between"><img src={`/icons/${icon}.svg`} alt="" className="size-13" /><span className="text-xl font-semibold">0{i + 1}</span></div><p className="text-2xl font-semibold">{text}</p></div>)}
          <div className="self-center lg:pl-6"><h2 className="text-2xl lg:text-3xl">Our space is your gateway to innovation and growth.</h2><p className="my-5 leading-7 text-body">Discover flexible workspaces, modern amenities and a vibrant community designed around the way you work.</p><Button href="/about-us/">More About Us</Button></div>
        </div>
      </section>

      <section className="band relative isolate mt-8 grid bg-[linear-gradient(140deg,#161616_64%,#d50100_64.1%)] px-5 pt-14 text-white sm:px-12 lg:grid-cols-[1.25fr_0.6fr_0.6fr] lg:items-end">
        <div className="self-center pb-10 lg:pb-16"><h2 className="text-2xl leading-snug lg:text-[2rem] lg:leading-[1.6]">Ready to experience Worksmith? Book a tour and discover modern workspaces, meeting rooms and premium amenities designed for productivity and creativity.</h2><Button href="/book-a-tour/" className="mt-8">Book a Tour</Button></div>
        <Image src="/images/host.png" alt="" width={606} height={1024} sizes="290px" className="mx-auto hidden h-auto w-72 lg:-mt-24 lg:block" />
        <div className="flex flex-wrap items-center gap-6 pb-12 lg:flex-col lg:items-start lg:pb-16">
          <p><span className="text-5xl font-bold lg:text-6xl">500+</span><br /><span className="text-lg font-semibold">Seats Available</span></p>
          <div className="rounded-2xl bg-white p-5 text-ink"><p className="font-semibold">100+ Seats Pre Booked</p><div className="mt-3 flex -space-x-4">{[1, 2, 3].map(n => <Image key={n} src={`/images/face-${n}.jpg`} alt="" width={58} height={58} className="size-14 rounded-full border-3 border-brand object-cover" />)}<span className="grid size-14 place-items-center rounded-full bg-brand text-2xl text-white" aria-hidden="true">+</span></div></div>
        </div>
      </section>

      <section id="workspaces" className="shell scroll-mt-28 py-16 lg:py-28">
        <div className="mb-12 grid gap-6 lg:grid-cols-[1.4fr_1fr] lg:items-end"><div><Eyebrow>Flexible Workspaces</Eyebrow><h2 className="title">Explore Workspace Designed for Every Need.</h2></div><p className="leading-7 text-body">From flexible desks to private cabins, we have a workspace solution for individuals, teams and businesses.</p></div>
        <SpaceGrid />
      </section>

      <div className="bg-[linear-gradient(#fff_50%,#f5f5f5_50%)]"><section className="band bg-night px-5 py-16 text-white lg:py-20">
        <Eyebrow className="justify-center">Location and Connectivity</Eyebrow>
        <ul className="mt-10 grid grid-cols-2 gap-8 text-center sm:grid-cols-3 lg:grid-cols-6">{nearby.map(([a, b]) => <li key={b}><p className="text-xl font-semibold">{a}</p><p className="mt-2 text-sm text-body-dark">{b}</p></li>)}</ul>
      </section></div>

      <section className="bg-mist py-16 lg:py-24"><Amenities title="Thoughtful Amenities for Better Workdays" tile="bg-white" /></section>
      <div className="bg-[linear-gradient(#f5f5f5_10%,#fff_10%)]"><Experience link /></div>
      <div className="py-16 lg:py-28"><Plans /></div>

      <section className="band relative isolate overflow-hidden bg-night px-5 py-16 text-white sm:px-12 lg:py-28">
        <Image src="/images/collaborate.webp" alt="" fill sizes="(max-width: 1376px) 100vw, 1376px" className="-z-10 object-cover opacity-30" />
        <Eyebrow>Why Worksmith</Eyebrow><h2 className="title">A Better Space<br />to Work &amp; Connect.</h2>
        <div className="mt-12 grid gap-12 lg:grid-cols-2">
          <div className="space-y-5 text-ink">{[['support', 'Work Flexibly', 'Choose from hot desks, dedicated desks, private offices and day passes.'], ['access', 'Meet & Collaborate', 'Use professional meeting rooms, conference spaces and discussion areas.']].map(([icon, h, t]) => <div key={h} className="flex gap-5 bg-white p-6">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={`/icons/${icon}.svg`} alt="" className="size-12 shrink-0" /><div><h3 className="text-xl">{h}</h3><p className="mt-3 leading-6 text-body">{t}</p></div></div>)}</div>
          <div className="self-end"><h3 className="text-2xl lg:text-3xl">Everything You Need<br />in One Place.</h3><div className="mt-6 grid grid-cols-2 gap-6">{[['20+', 'Amenities'], ['9+', 'Workspace Options']].map(([n, l]) => <p key={l} className="text-lg font-semibold"><span className="block text-5xl font-bold lg:text-6xl">{n}</span>{l}</p>)}</div></div>
        </div>
      </section>

      <div className="py-16 lg:py-28"><Faq /></div>
      <section className="bg-mist py-16 lg:py-28"><div className="shell"><div className="mb-12 grid gap-6 lg:grid-cols-2 lg:items-end"><div><Eyebrow>From Our Blogs</Eyebrow><h2 className="title">Ideas from the<br />Worksmith Desk</h2></div><p className="leading-7 text-body">Practical ideas, workspace tips and insights to help you work better, connect with others and make the most of your workday.</p></div><Posts posts={posts} /></div></section>
      <div className="bg-[linear-gradient(#f5f5f5_50%,#fff_50%)]"><TourStrip /></div>
      <div className="pt-16 lg:pt-28"><Contact /></div>
    </>
  )
}
