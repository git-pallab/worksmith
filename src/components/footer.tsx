import Link from 'next/link'

export function Footer() {
  return (
    <footer className="band mt-20 bg-mist px-5 py-12 sm:px-12 lg:mt-28 lg:pt-20">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo-wide.svg" alt="Worksmith" width={1280} height={156} loading="lazy" className="h-auto w-full" />
      <div className="mt-10 flex flex-col gap-4 border-t border-black/40 pt-8 text-sm sm:flex-row sm:justify-between lg:mt-16">
        <p>Copyright © {new Date().getFullYear()} Worksmith Pvt. Ltd. | All Rights Reserved.</p>
        <p className="flex gap-7"><Link href="/privacy-policy/" className="hover:text-brand">Privacy Policy</Link><Link href="/terms-conditions/" className="hover:text-brand">Terms &amp; Conditions</Link></p>
      </div>
    </footer>
  )
}
