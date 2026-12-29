import Image from 'next/image'
import { getPrices } from '@/lib/catalog'
import { fmtDate, money } from '@/lib/format'
import { getContact, getFaqs, getPlanTexts, type PostCard } from '@/lib/content'
import { amenities, experiences, plans } from '@/lib/site'
import { spaceHref, spaces } from '@/lib/spaces'
import { LeadForm } from './lead-form'
import { Slider } from './slider'
import { Button, Eyebrow, TextLink } from './ui'

const Icon = ({ name, className = 'size-8' }: { name: string; className?: string }) => (
  // eslint-disable-next-line @next/next/no-img-element
  <img src={`/icons/${name}.svg`} alt="" loading="lazy" className={`${className} shrink-0 object-contain`} />
)

export const Amenities = ({ title, tile }: { title: string; tile: string }) => (
  <div className="shell">
    <Eyebrow className="justify-center">Amenities Showcase</Eyebrow>
    <h2 className="title text-center">{title}</h2>
    <ul className="mt-10 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4 lg:gap-6">
      {amenities.map(([icon, label]) => <li key={icon} className={`flex flex-col gap-3 p-4 text-base font-semibold sm:flex-row sm:items-center sm:gap-5 sm:px-6 lg:text-lg ${tile}`}><Icon name={icon} />{label}</li>)}
    </ul>
  </div>
)

const experienceIcons = ['w-network', 'wellness', 'gaming', 'pool', 'booth']
export const Experience = ({ link }: { link?: boolean }) => (
  <section className="band bg-night px-5 py-16 text-white sm:px-12 lg:py-28">
    <div className="grid gap-6 lg:grid-cols-2">
      <div><Eyebrow>The Worksmith Experience</Eyebrow><h2 className="title">Thoughtful Amenities. Better Workdays.</h2></div>
      <div className="max-w-lg self-end"><p className="leading-7 text-body-dark">From collaborative spaces to everyday essentials, Worksmith offers amenities that keep your workday productive, comfortable and inspiring.</p>{link && <div className="mt-4"><Button href="/facilities/">Explore Amenities</Button></div>}</div>
    </div>
    <div className="mt-12 grid gap-x-5 gap-y-8 lg:grid-cols-2">
      {experiences.map((e, i) => (
        <article key={e.title} className={i === 0 ? 'lg:col-span-2' : ''}>
          <Slider images={e.images} label={e.title} sizes={i === 0 ? '(max-width: 1376px) 100vw, 1280px' : '(max-width: 1024px) 100vw, 640px'} />
          <div className="mt-4 flex gap-4"><span className="grid size-16 shrink-0 place-items-center rounded-md bg-brand"><Icon name={experienceIcons[i]} className={`size-8 ${i ? 'brightness-0 invert' : ''}`} /></span><div><h3 className="text-xl">{e.title}</h3><p className="mt-1.5 text-sm leading-5 text-body-dark">{e.text}</p></div></div>
        </article>
      ))}
    </div>
  </section>
)

export const SpaceGrid = async () => {
  const prices = await getPrices()
  return <ul className="grid gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
    {spaces.map(s => (
      <li key={s.slug} className="grid grid-cols-[38%_1fr] bg-mist sm:flex sm:flex-col">
        <div className="relative min-h-44 sm:h-68">
          <Image src={`/images/${s.slug}.webp`} alt="" fill sizes="(max-width: 640px) 40vw, (max-width: 1024px) 50vw, 420px" className="object-cover" />
          <p className="absolute top-2 left-2 rounded-full bg-brand px-3 py-1 text-xs text-white sm:top-5 sm:left-5 sm:px-4 sm:py-1.5 sm:text-sm">{s.tag}</p>
          <span className="absolute right-5 -bottom-9 hidden size-18 sm:grid place-items-center rounded-full bg-brand"><Icon name={`w-${s.slug}`} className="size-10" /></span>
        </div>
        <div className="flex flex-1 flex-col p-4 sm:p-6"><h3 className="text-xl sm:pr-20 sm:text-2xl">{s.name}</h3>{prices?.[s.slug] !== undefined && <p className="mt-1 font-semibold">{money(prices[s.slug])} <span className="font-normal text-body">/ {['flexible-desks', 'day-passes'].includes(s.slug) ? 'day' : 'hour'}</span></p>}<p className="my-2 flex-1 text-sm leading-5 text-body sm:my-4 sm:text-base sm:leading-6">{s.text}</p><TextLink href={spaceHref(s)}>{s.checkout === 'instant' ? 'Book Now' : 'Get Quote'}<span className="sr-only"> for {s.name}</span></TextLink></div>
      </li>
    ))}
  </ul>
}

export async function Plans() {
  const [prices, texts] = await Promise.all([getPrices(), getPlanTexts()])
  const [top, ...rest] = plans
  const card = (p: (typeof plans)[number], cls: string, dark = false) => { const t = texts[p.priceKey] ?? { name: '', text: '', items: [] }; return (
    <article key={p.priceKey} className={`flex flex-col p-6 sm:p-8 ${cls}`}>
      {dark && <p className="mx-auto mb-5 rounded-full bg-brand px-7 py-3 text-sm">Top Plan</p>}
      <h3 className={`text-2xl lg:text-3xl ${dark ? 'text-center' : ''}`}>{t.name}</h3>
      <p className={`mt-4 ${dark ? 'text-center text-body-dark' : 'text-body'}`}>{t.text}</p>
      {prices?.[p.priceKey] !== undefined && <p className={`mt-5 ${dark ? 'text-center' : ''}`}><span className="text-4xl font-bold">{money(prices[p.priceKey])}</span> / {p.per}</p>}
      <ul className="my-7 flex-1 space-y-3 text-[0.95rem] font-medium">{t.items.map(i => <li key={i} className="flex gap-3.5"><svg viewBox="0 0 20 20" className="mt-0.5 size-5 shrink-0" aria-hidden="true"><circle cx="10" cy="10" r="10" fill="#d50100" /><path d="m5.8 10.3 2.8 2.8 5.6-6" fill="none" stroke="#fff" strokeWidth="2" /></svg>{i}</li>)}</ul>
      <Button href={p.space === 'day-passes' ? '/booking-space/?space=day-passes' : `/get-quote/?space=${p.space}`}>{p.space === 'day-passes' ? 'Book Now' : 'Get Quote'}<span className="sr-only"> for {t.name}</span></Button>
    </article>
  ) }
  return (
    <section className="shell grid gap-6 lg:grid-cols-3">
      <div className="lg:col-span-2 lg:col-start-2"><Eyebrow>Membership Plans</Eyebrow><h2 className="title">Find Your<br />Perfect Workspace.</h2></div>
      {card(top, 'bg-night text-white lg:col-start-1 lg:row-span-2 lg:row-start-1', true)}
      {rest.map((p, i) => card(p, i ? 'border border-black/10' : 'bg-mist'))}
    </section>
  )
}

export const Faq = async () => (
  <section className="shell grid gap-12 lg:grid-cols-2 lg:gap-20">
    <div className="relative min-h-110 lg:min-h-0">
      <Image src="/images/desk-window.webp" alt="A member working at a desk by the window" fill sizes="(max-width: 1024px) 100vw, 620px" className="object-cover" />
      <div className="absolute bottom-0 left-0 w-11/12 bg-night p-8 text-white"><h2 className="text-2xl lg:text-3xl">Still have questions? We’re here to help, reach out to us anytime!</h2><Button href="/contact-us/" className="mt-8">Contact Us</Button></div>
    </div>
    <div className="lg:py-12">
      <Eyebrow>Questions Answered</Eyebrow><h2 className="title mb-6">Everything You Need to Know</h2>
      {(await getFaqs()).map(({ q, a }, i) => (
        <details key={q} name="faq" open={i === 0} className="group border-b border-black/20">
          <summary className="flex cursor-pointer list-none justify-between gap-4 py-5 text-lg font-semibold [&::-webkit-details-marker]:hidden">{q}<svg viewBox="0 0 20 20" className="mt-1 size-5 shrink-0 text-brand transition-transform group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m3 7 7 7 7-7" /></svg></summary>
          <p className="pb-5 leading-7 whitespace-pre-line text-body">{a}</p>
        </details>
      ))}
    </div>
  </section>
)

export async function Contact() {
  const site = await getContact()
  return (
  <section className="shell grid items-center gap-12 lg:grid-cols-[1fr_1.15fr]">
    <div>
      <Eyebrow>Contact Us</Eyebrow><h2 className="title">Get in Touch.</h2>
      <p className="mt-5 max-w-md leading-7 text-body">Have questions about our workspaces or want to visit Worksmith? Send us a message and our team will get back to you.</p>
      <h3 className="mt-9 text-2xl">Contact information</h3>
      <dl className="mt-6 grid gap-6 sm:grid-cols-2 [&_dd]:mt-1 [&_dd]:font-medium [&_dd]:text-brand [&_dt]:text-lg [&_dt]:font-semibold">
        <div><dt>Phone Number</dt><dd><a href={site.phoneHref}>{site.phone}</a></dd></div>
        <div><dt>Email Address</dt><dd><a href={`mailto:${site.email}`}>{site.email}</a></dd></div>
        <div className="sm:col-span-2"><dt>Address</dt><dd><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('Worksmith, ' + site.address)}`} target="_blank" rel="noopener">{site.address}</a></dd></div>
      </dl>
    </div>
    <LeadForm kind="contact" title="Got Questions? We're Here to Help!" />
  </section>
  )
}

export const Posts = ({ posts }: { posts: PostCard[] }) => (
  <ul className="grid gap-7 lg:grid-cols-3">
    {posts.map(p => (
      <li key={p.slug} className="relative flex flex-col bg-white">
        <div className="relative h-48 lg:h-96"><Image src={p.cover} alt={p.cover_alt} fill sizes="(max-width: 1024px) 100vw, 410px" className="object-cover" /></div>
        <div className="p-7"><time dateTime={p.published_at} className="text-sm text-body">{fmtDate(p.published_at)}</time><h3 className="mt-3 text-2xl"><a href={`/${p.slug}/`} className="after:absolute after:inset-0 hover:text-brand">{p.title}</a></h3><p className="mt-3 leading-6 text-body">{p.excerpt}</p></div>
      </li>
    ))}
  </ul>
)
