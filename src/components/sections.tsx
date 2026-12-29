import Image from 'next/image'
import Link from 'next/link'
import { getPrices, gstNote } from '@/lib/catalog'
import { fmtDate, money } from '@/lib/format'
import { getContact, getFaqs, getPlanTexts, type PostCard } from '@/lib/content'
import { amenities, amenityWall, nearby, plans } from '@/lib/site'
import { spaceCards, spaceHref } from '@/lib/spaces'
import { Icon } from './icon'
import { LeadForm } from './lead-form'
import { Button, Eyebrow } from './ui'

export async function SpaceGrid() {
  const prices = await getPrices()
  return (
    <>
      <ul className="grid gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
        {spaceCards.map(s => { const p = prices?.of[s.slug], label = s.checkout === 'instant' ? 'Book now' : 'Get a quote'; return (
          <li key={s.slug} className="zoom grid grid-cols-[36%_minmax(0,1fr)] rounded-xl border border-line bg-white sm:flex sm:flex-col">
            <div className="relative min-h-32 overflow-hidden sm:aspect-4/3">
              <Image src={`/images/${s.image}.webp`} alt={`${s.name} at Worksmith`} fill sizes="(max-width: 640px) 36vw, (max-width: 1024px) 50vw, 310px" className="object-cover" />
              <p className="absolute bottom-1.5 left-1.5 flex items-center gap-1.5 rounded-md bg-white px-2 py-1 text-xs font-semibold whitespace-nowrap sm:bottom-3 sm:left-3 sm:px-2.5 sm:text-sm"><Icon name={s.slug === 'virtual-office' ? 'mail' : 'users-round'} className="hidden size-4 text-brand sm:block" />{s.people}</p>
            </div>
            <div className="flex flex-1 flex-col gap-1.5 p-4 sm:p-4.5"><h3 className="text-xl">{s.name}</h3><p className="flex-1 text-[0.95rem] text-body">{s.text}</p>
              {p && <p className="mt-1 text-body"><strong className="text-xl text-ink">{money(p.paise)}</strong> per {p.per}</p>}
              <Button href={spaceHref(s)} className="mt-2 min-h-11.5! w-full px-3!">{label}<span className="sr-only">: {s.name}</span></Button></div>
          </li>
        ) })}
      </ul>
      {prices && <p className="mt-5 text-[0.95rem] text-body">{gstNote(prices)}</p>}
    </>
  )
}

export const AmenityList = () => (
  <ul className="mt-5 grid gap-x-6 gap-y-0.5 sm:grid-cols-2">
    {amenities.map(([icon, label]) => <li key={label} className="flex items-center gap-3 border-b border-line py-2.5 font-medium"><Icon name={icon} className="size-5.5 text-brand" />{label}</li>)}
  </ul>
)

export const AmenityWall = () => (
  <section className="bg-night py-16 text-white lg:py-18"><div className="shell">
    <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-5">
      <div className="flex-[1.2_1_380px]"><Eyebrow>The Worksmith Experience</Eyebrow><h2 className="title max-w-xl">Thoughtful Amenities. Better Workdays.</h2></div>
      <div className="flex-[1_1_320px]"><p className="leading-7 text-body-dark">From collaborative spaces to everyday essentials, Worksmith offers amenities that keep your workday productive, comfortable and inspiring.</p><Button href="/facilities/" className="mt-4">Explore Amenities</Button></div>
    </div>
    <ul className="mt-8 grid gap-2.5 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
      {amenityWall.map(a => (
        <li key={a.title} className={`zoom relative h-52 rounded-xl bg-field sm:h-75 ${a.wide ? 'sm:col-span-2' : ''}`}>
          <Image src={`/images/${a.image}`} alt={a.alt} fill sizes={a.wide ? '(max-width: 1320px) 100vw, 640px' : '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 320px'} className="object-cover" style={{ objectPosition: a.position }} />
          <div className="absolute inset-x-0 bottom-0 flex items-center gap-3 bg-linear-to-t from-black/85 from-40% to-transparent px-4.5 pt-16 pb-4.5"><span className="grid size-11.5 shrink-0 place-items-center rounded-lg bg-brand"><Icon name={a.icon} className="size-6" /></span><div><h3 className="text-[1.19rem] leading-tight">{a.title}</h3><p className="mt-0.5 text-[0.95rem] text-white/90">{a.text}</p></div></div>
        </li>
      ))}
    </ul>
  </div></section>
)

/** The three plans. `short` shows the first features only, for the homepage. */
export async function Plans({ short }: { short?: boolean }) {
  const [prices, texts] = await Promise.all([getPrices(), getPlanTexts()])
  const Title = short ? 'h3' : 'h2'
  return (
    <div className="grid gap-5 lg:grid-cols-3 lg:gap-6">
      {plans.map(({ priceKey, space, best }) => {
        const t = texts[priceKey] ?? { name: '', text: '', items: [] }, p = prices?.of[priceKey], online = space === 'day-passes'
        return (
          <article key={priceKey} className={`flex flex-col gap-3.5 rounded-xl bg-white p-6 lg:p-7 ${best ? 'border-2 border-brand' : 'border border-line'}`}>
            <div className="flex flex-wrap items-start justify-between gap-2"><Title className="text-[1.375rem]">{t.name}</Title>{best && <span className="rounded-md bg-tint px-2.5 py-1 text-sm font-semibold text-brand-dark">Best for teams</span>}</div>
            <p className="text-body">{t.text}</p>
            {p && <p className="text-body"><strong className="text-4xl tracking-tight text-ink">{money(p.paise)}</strong> per {p.per}</p>}
            <ul className="mb-1.5 flex flex-1 flex-col gap-2.5">{(short ? t.items.slice(0, 5) : t.items).map(i => <li key={i} className="flex gap-2.5"><Icon name="check" className="mt-0.5 size-5 text-brand" />{i}</li>)}</ul>
            <Button href={`${online ? '/booking-space/' : '/get-quote/'}?space=${space}`} look={best ? 'red' : 'line'} className="w-full">{online ? 'Book this pass' : 'Get a quote'}<span className="sr-only">: {t.name}</span></Button>
          </article>
        )
      })}
    </div>
  )
}
export const PriceNote = async ({ className = '' }: { className?: string }) => <p className={`text-[1.05rem] text-body ${className}`}>{gstNote(await getPrices())} Monthly plans end with 30 days’ notice.</p>

export const Faq = async () => (
  <section className="shell grid items-center gap-8 py-16 lg:grid-cols-2 lg:gap-14 lg:py-18">
    <div className="zoom rounded-2xl bg-night text-white">
      <div className="relative h-64 overflow-hidden sm:h-82"><Image src="/images/desk-window.webp" alt="A member working at a desk by the window" fill sizes="(max-width: 1024px) 100vw, 620px" className="object-cover object-[center_72%]" /></div>
      <div className="relative bg-night p-7 pt-6"><h2 className="text-2xl leading-snug">Still have questions? We’re here to help, reach out to us anytime!</h2><Button href="/contact-us/" className="mt-5">Contact Us</Button></div>
    </div>
    <div>
      <Eyebrow>Questions Answered</Eyebrow><h2 className="title mb-3.5">Everything You Need to Know</h2>
      {(await getFaqs()).map(({ q, a }, i) => (
        <details key={q} name="faq" open={i === 0} className="group border-b border-black/20">
          <summary className="flex list-none justify-between gap-4 rounded-md py-4 text-lg font-semibold [&::-webkit-details-marker]:hidden">{q}<Icon name="chevron-down" className="mt-0.5 size-5.5 text-brand transition-transform group-open:rotate-180 motion-reduce:transition-none" /></summary>
          <p className="pb-4.5 leading-relaxed whitespace-pre-line text-body">{a}</p>
        </details>
      ))}
    </div>
  </section>
)

export async function ContactDetails() {
  const c = await getContact(), link = 'font-semibold text-brand-dark underline underline-offset-3'
  return (
    <>
      <ul className="space-y-1.5 leading-relaxed">
        <li><a href={c.phoneHref} className={`${link} inline-block py-1`}>{c.phone}</a></li><li><a href={`mailto:${c.email}`} className={`${link} inline-block py-1`}>{c.email}</a></li>
        <li>{c.address}<br /><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('Worksmith, ' + c.address)}`} target="_blank" rel="noopener" className={`${link} inline-block py-1`}>Open in Google Maps</a></li>
      </ul>
      <ul className="mt-6 grid grid-cols-2 gap-x-5 gap-y-3.5 border-t border-line pt-5.5 sm:grid-cols-3">{nearby.map(([a, b]) => <li key={b}><strong className="text-lg">{a}</strong><br /><span className="text-[0.95rem] text-body">{b}</span></li>)}</ul>
    </>
  )
}

export const Contact = () => (
  <section id="contact" className="shell grid items-center gap-10 py-16 lg:grid-cols-2 lg:gap-14 lg:py-18">
    <div><Eyebrow>Contact Us</Eyebrow><h2 className="title">Get in Touch.</h2><p className="mt-4 mb-5 leading-7 text-body">Have questions about our workspaces or want to visit Worksmith? Send us a message and our team will get back to you.</p><ContactDetails /></div>
    <LeadForm kind="contact" title="Got Questions? We're Here to Help!" dark />
  </section>
)

/** Blog cards. On the homepage only the photo and the title; on the blog page also the date and summary. */
export const Posts = ({ posts, full }: { posts: PostCard[]; full?: boolean }) => { const Title = full ? 'h2' : 'h3'; return (
  <ul className="grid gap-5 md:grid-cols-2 lg:grid-cols-3 lg:gap-6">
    {posts.map((p, i) => (
      <li key={p.slug} className={`zoom relative flex flex-col rounded-xl bg-white ${full ? 'border border-line' : ''}`}>
        <div className="relative aspect-16/10 overflow-hidden"><Image src={p.cover} alt={p.cover_alt} fill sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 410px" preload={full && i === 0} className="object-cover" /></div>
        <div className="p-5.5">{full && <time dateTime={p.published_at} className="mb-2 block text-sm text-body">{fmtDate(p.published_at)}</time>}<Title className="text-xl leading-snug"><Link href={`/${p.slug}/`} className="after:absolute after:inset-0 hover:text-brand-dark">{p.title}</Link></Title>{full && <p className="mt-2.5 text-body">{p.excerpt}</p>}</div>
      </li>
    ))}
  </ul>
) }
