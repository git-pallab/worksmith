import Image from 'next/image'
import Link from 'next/link'
import type { LeadKind } from '@/lib/lead-schema'
import { Icon, type IconName } from './icon'
import { LeadForm } from './lead-form'
import { ContactDetails } from './sections'
import { Crumbs } from './ui'

const tabs: [LeadKind, string, string][] = [['quote', 'Get a quote', '/get-quote/'], ['tour', 'Book a tour', '/book-a-tour/'], ['contact', 'Ask a question', '/contact-us/']]

const pages: Record<LeadKind, { title: string; text: string; image: string; alt: string; next?: [IconName, string, string][] }> = {
  quote: {
    title: 'Tell us what you need', text: 'Share your team size and start date, and we will prepare a written quote for you.', image: 'md-cabins', alt: 'A private cabin at Worksmith with a marble wall',
    next: [['message-square-text', 'We call or write to you', 'To check the size, dates and extras.'], ['file-text', 'You get a written quote', 'With GST and what is included.'], ['pen-line', 'Accept online', 'Sign in with the same email address to see and accept it.']],
  },
  tour: {
    title: 'See the space before you decide', text: 'Choose a day and time that suits you. We will show you the desks, rooms and amenities.', image: 'collaborate', alt: 'Members working together at a long table',
    next: [['calendar-days', 'We confirm your time', 'Our team contacts you to agree on it.'], ['map-pin', 'Meet us at reception', 'Give your name at the front desk.'], ['armchair', 'Look around and ask anything', 'Desks, cabins, rooms and amenities.']],
  },
  contact: { title: 'Get in touch', text: 'Ask us anything about our workspaces. Our team will get back to you.', image: 'reception', alt: 'Members talking beside the Worksmith reception desk' },
}

/** Quote, tour and question forms share one page design, each at its own address. */
export function EnquiryPage({ kind, space }: { kind: LeadKind; space?: string }) {
  const p = pages[kind], label = tabs.find(t => t[0] === kind)![1]
  return (
    <section className="shell pt-5 pb-16 lg:pb-20">
      <Crumbs items={kind === 'contact' ? [['Contact']] : [['Contact', '/contact-us/'], [label]]} />
      <div className="mt-2 grid gap-8 lg:grid-cols-[1.3fr_1fr]">
        <div className="min-w-0">
          <h1 className="page-title">{p.title}</h1><p className="mt-2.5 mb-5 text-lg text-body">{p.text}</p>
          <nav aria-label="How can we help?" className="mb-4 flex w-fit max-w-full gap-1 rounded-xl bg-[#eceae6] p-1">
            {tabs.map(([k, t, href]) => <Link key={k} href={href} scroll={false} aria-current={k === kind ? 'page' : undefined} className={`flex min-h-11 items-center rounded-lg px-3 text-center text-[0.95rem] leading-tight font-semibold sm:px-4 ${k === kind ? 'bg-white shadow-sm' : 'text-body hover:text-ink'}`}>{t}</Link>)}
          </nav>
          <LeadForm key={kind} kind={kind} space={space} />
        </div>
        <aside className="flex min-w-0 flex-col gap-4">
          <div className="relative min-h-65 flex-1 overflow-hidden rounded-xl lg:max-h-180"><Image src={`/images/${p.image}.webp`} alt={p.alt} fill sizes="(max-width: 1024px) 100vw, 540px" className="object-cover" /></div>
          <div className="rounded-xl border border-line bg-white p-5.5"><h2 className="mb-4 text-lg">{p.next ? 'What happens next' : 'Visit, call or write'}</h2>
            {p.next ? <ol className="space-y-3.5">{p.next.map(([icon, t, d]) => <li key={t} className="flex gap-3"><Icon name={icon} className="size-5.5 text-brand" /><span><strong className="font-semibold">{t}</strong><br /><span className="text-[0.95rem] text-body">{d}</span></span></li>)}</ol> : <ContactDetails />}
          </div>
        </aside>
      </div>
    </section>
  )
}
