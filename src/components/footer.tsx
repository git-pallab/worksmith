import Link from 'next/link'
import { getContact, socials } from '@/lib/content'

export async function Footer() {
  const c = await getContact(), links = socials.filter(([k]) => c[k])
  return (
    <footer className="bg-mist"><div className="band px-5 pt-12 pb-9 sm:px-6 lg:pt-15">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo-wide.svg" alt="Worksmith" width={1280} height={156} loading="lazy" className="h-auto w-full" />
      <div className="mt-10 flex flex-col gap-4 border-t border-black/40 pt-8 text-sm sm:flex-row sm:justify-between lg:mt-12">
        <p>Copyright © {new Date().getFullYear()} Worksmith Pvt. Ltd. | All Rights Reserved.</p>
        <p className="flex flex-wrap gap-x-7 gap-y-3">{links.map(([k, name]) => <a key={k} href={c[k]} target="_blank" rel="noopener" className="hover:text-brand-dark hover:underline">{name}</a>)}<Link href="/blog/" className="hover:text-brand-dark hover:underline">Blog</Link><Link href="/privacy-policy/" className="hover:text-brand-dark hover:underline">Privacy Policy</Link><Link href="/terms-conditions/" className="hover:text-brand-dark hover:underline">Terms &amp; Conditions</Link></p>
      </div>
    </div></footer>
  )
}
