import Image from 'next/image'
import Link from 'next/link'

export const Arrow = () => (
  <svg viewBox="0 0 16 16" className="size-4 shrink-0" aria-hidden="true"><circle cx="8" cy="8" r="8" fill="currentColor" /><path d="M6.6 4.6 10 8l-3.4 3.4" fill="none" stroke="var(--arrow, #d50100)" strokeWidth="1.8" /></svg>
)

export function Button({ href, children, className = '' }: { href: string; children: React.ReactNode; className?: string }) {
  return <Link href={href} className={`inline-flex min-h-13 items-center justify-center gap-2.5 bg-brand px-8 py-4 font-semibold text-white transition-colors hover:bg-brand-dark ${className}`}>{children}<Arrow /></Link>
}

export function TextLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <Link href={href} className="inline-flex items-center gap-2.5 py-2 font-semibold text-brand [--arrow:#fff] hover:underline">{children}<Arrow /></Link>
}

export function Eyebrow({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <p className={`mb-4 flex items-center gap-2.5 font-semibold ${className}`}>
      <svg viewBox="0 0 20 20" className="size-5 text-brand" aria-hidden="true"><path d="M10 1v18M2.2 5.5l15.6 9M17.8 5.5l-15.6 9" stroke="currentColor" strokeWidth="3.6" /></svg>
      {children}
    </p>
  )
}

export function PageHero({ title, accent, crumb, image, as: Heading = 'h1' }: { title: string; accent?: string; crumb: string; image: string; as?: 'h1' | 'p' }) {
  return (
    <section className="band relative isolate flex min-h-64 items-center overflow-hidden bg-night sm:min-h-85">
      <Image src={`/images/${image}`} alt="" fill preload sizes="(max-width: 1376px) 100vw, 1376px" className="-z-10 object-cover opacity-45 grayscale" />
      <Heading className="px-5 pb-10 text-4xl font-bold text-white sm:px-12 sm:text-6xl lg:text-7xl">{title} {accent && <span className="text-[#ff2a28]">{accent}</span>}</Heading>
      <nav aria-label="Breadcrumb" className="absolute bottom-0 left-5 bg-white px-5 pt-3 pb-1 text-lg font-medium sm:left-12"><Link href="/" className="text-brand">Home</Link> / {crumb}</nav>
    </section>
  )
}
