import Image from 'next/image'
import Link from 'next/link'
import { Hero } from '@/components/hero'
import { JsonLd } from '@/components/json-ld'
import { AmenityList, AmenityWall, Contact, Faq, Plans, Posts, PriceNote, SpaceGrid } from '@/components/sections'
import { SpaceSearch } from '@/components/space-search'
import { Button, Eyebrow } from '@/components/ui'
import { getBookable } from '@/lib/catalog'
import { getContact, getPosts, socials } from '@/lib/content'
import { siteUrl } from '@/lib/site'

// Edits show at once; this catches scheduled blog posts.
export const revalidate = 600
export const metadata = { alternates: { canonical: '/' } }

export default async function Home() {
  const [posts, c, { types, hours }] = await Promise.all([getPosts(3), getContact(), getBookable()])
  return (
    <>
      <JsonLd data={{ '@type': 'LocalBusiness', name: 'Worksmith', url: siteUrl, image: `${siteUrl}/images/hero-1.jpg`, logo: `${siteUrl}/logo.svg`, telephone: c.phone, email: c.email, address: c.address, sameAs: socials.map(([k]) => c[k]).filter(Boolean) }} />
      <Hero>
        <Eyebrow>Coworking Space In Gachibowli</Eyebrow>
        <h1 className="max-w-175 text-[clamp(2.6rem,5.8vw,5.1rem)] leading-[1.03] font-semibold tracking-[-0.03em]">Redefining How You Work &amp; Connect</h1>
        <p className="mt-5 max-w-130 text-lg leading-relaxed text-white/95">Desks, meeting rooms and private cabins by the hour, day or month. Choose a space, pick a time and book online.</p>
        <div className="mt-7 flex flex-wrap gap-3"><Button href="/booking-space/" className="min-h-14!">Book Space</Button><Button href="/book-a-tour/" look="glass" className="min-h-14!">Book a Tour</Button></div>
      </Hero>

      <section id="workspaces" className="bg-mist pb-16 lg:pb-20"><div className="shell">
        {types.length > 0 && <div className="relative -top-17 -mb-17"><SpaceSearch types={types} hours={hours} /></div>}
        <div className="mb-8 flex flex-wrap items-end justify-between gap-x-12 gap-y-3.5 pt-14 lg:pt-16"><h2 className="title max-w-xl">Explore Workspace Designed for Every Need.</h2><p className="max-w-lg leading-7 text-body">From flexible desks to private cabins, we have a workspace solution for individuals, teams and businesses.</p></div>
        <SpaceGrid />
      </div></section>

      <section className="shell grid items-center gap-8 py-16 lg:grid-cols-2 lg:gap-14 lg:py-20">
        <div className="relative aspect-5/4 overflow-hidden rounded-2xl"><Image src="/images/community.webp" alt="Members working and talking in the Worksmith café" fill sizes="(max-width: 1024px) 100vw, 620px" className="object-cover" /></div>
        <div><h2 className="title">Everything your day needs is already here</h2><p className="mt-2.5 text-[1.05rem] text-body">Included with every pass and membership, unless we say otherwise.</p><AmenityList /></div>
      </section>

      <AmenityWall />

      <section className="bg-mist py-16 lg:py-20"><div className="shell">
        <h2 className="title">Plans that fit how you work</h2><PriceNote className="mt-2" /><div className="mt-8"><Plans short /></div>
        <p className="mt-5"><Link href="/pricing/" className="inline-block py-1.5 font-semibold text-brand-dark underline underline-offset-3">Compare every plan and space</Link></p>
      </div></section>

      <Faq />

      <section id="blog" className="bg-mist py-16"><div className="shell">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-x-12 gap-y-4"><div><Eyebrow>From Our Blogs</Eyebrow><h2 className="title max-w-md">Ideas from the Worksmith Desk</h2></div><p className="max-w-xl leading-7 text-body">Practical ideas, workspace tips and insights to help you work better, connect with others and make the most of your workday.</p></div><Posts posts={posts} />
      </div></section>

      <Contact />
    </>
  )
}
