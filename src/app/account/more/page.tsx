import Link from 'next/link'
import { PageTitle } from '@/components/app/kit'
import { requireMe } from '@/lib/auth'

const links = [
  ['/account/pass/', 'My pass', 'Show this code at reception to check in'],
  ['/account/visitors/', 'Visitors', 'Tell reception who is coming to see you'],
  ['/account/support/', 'Support', 'Report a problem or ask our team'],
  ['/account/quotes/', 'Quotes and tours', 'Answer quotes and see your tour times'],
  ['/account/profile/', 'Profile', 'Your name, phone and invoice details'],
]

export default async function More() {
  await requireMe('/account/more/')
  return <><PageTitle>More</PageTitle><ul className="divide-y divide-black/10 border border-black/10 bg-white">{links.map(([href, title, text]) => <li key={href}><Link href={href} className="flex items-center justify-between gap-4 p-4 hover:text-brand"><span><span className="block font-semibold">{title}</span><span className="text-sm text-body">{text}</span></span><span aria-hidden className="text-xl">›</span></Link></li>)}</ul></>
}
