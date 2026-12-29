import Link from 'next/link'
import { Plans, PriceNote } from '@/components/sections'
import { PageHead } from '@/components/ui'
import { getPrices } from '@/lib/catalog'
import { getPlanTexts } from '@/lib/content'
import { money } from '@/lib/format'
import { planCompare, plans } from '@/lib/site'
import { spaceCards, spaceHref } from '@/lib/spaces'

export const metadata = { title: 'Membership Plans & Pricing', description: 'Prices for day passes, weekly plans and team memberships at Worksmith in Gachibowli, Hyderabad.', alternates: { canonical: '/pricing/' } }

const cell = 'px-4.5 py-3.5 text-left align-top'
const Table = ({ caption, head, children }: { caption: string; head: React.ReactNode[]; children: React.ReactNode }) => (
  // Focusable, so people without a mouse can scroll a wide table on a small screen.
  <div role="region" aria-label={caption} tabIndex={0} className="relative mt-4 overflow-x-auto rounded-xl border border-line"><table className="w-full min-w-170 border-collapse"><caption className="sr-only">{caption}</caption>
    <thead className="bg-mist text-sm text-body"><tr>{head.map((h, i) => <th key={i} scope="col" className={`${cell} font-semibold`}>{h}</th>)}</tr></thead><tbody className="[&_tr]:border-t [&_tr]:border-line">{children}</tbody></table></div>
)

export default async function Pricing() {
  const [prices, texts] = await Promise.all([getPrices(), getPlanTexts()])
  return (
    <div className="shell pb-16 lg:pb-20">
      <PageHead crumbs={[['Pricing']]} title="Simple prices for every kind of work" text={<PriceNote />} />
      <div className="mt-7"><Plans /></div>
      <h2 className="mt-14 text-3xl">Compare plans</h2>
      <Table caption="Plan comparison" head={['What you get', ...plans.map(p => texts[p.priceKey]?.name)]}>{planCompare.map(([k, ...v]) => <tr key={k}><th scope="row" className={`${cell} font-semibold`}>{k}</th>{v.map((x, i) => <td key={i} className={cell}>{x}</td>)}</tr>)}</Table>
      <h2 className="mt-14 text-3xl">Rooms, desks and longer stays</h2>
      <Table caption="Room and desk prices" head={['Space', 'Size', 'Price', 'Shortest booking', <span key="a" className="sr-only">Action</span>]}>{spaceCards.map(s => { const p = prices?.of[s.slug]; return <tr key={s.slug}><th scope="row" className={`${cell} font-semibold`}>{s.name}</th><td className={cell}>{s.people}</td><td className={cell}>{p ? `${money(p.paise)} per ${p.per}` : 'Ask us'}</td><td className={cell}>{p ? `${p.min} ${p.per}${p.min > 1 ? 's' : ''}` : ''}</td><td className={`${cell} text-right! whitespace-nowrap`}><Link href={spaceHref(s)} className="-my-2 inline-block py-2 font-semibold text-brand-dark underline underline-offset-3">{s.checkout === 'instant' ? 'Book' : 'Get a quote'}<span className="sr-only">: {s.name}</span></Link></td></tr> })}</Table>
    </div>
  )
}
