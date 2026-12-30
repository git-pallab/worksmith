import Link from 'next/link'
import { Icon } from './icon'

export const Arrow = () => (
  <svg viewBox="0 0 16 16" className="size-4 shrink-0" aria-hidden="true"><circle cx="8" cy="8" r="8" fill="currentColor" /><path d="M6.6 4.6 10 8l-3.4 3.4" fill="none" stroke="var(--arrow, #d50100)" strokeWidth="1.8" /></svg>
)

const looks = {
  red: 'border-brand bg-brand text-white hover:border-brand-dark hover:bg-brand-dark hover:[--arrow:#a80100]',
  line: 'border-black/20 bg-white text-ink [--arrow:#fff] hover:border-ink',
  glass: 'border-white/65 bg-night/55 text-white [--arrow:#2a2a2a] hover:bg-night',
}
export const buttonClass = (look: keyof typeof looks = 'red', className = '') => `inline-flex min-h-13 items-center justify-center gap-2.5 rounded-lg border px-6 py-2.5 font-semibold transition-colors ${looks[look]} ${className}`

export function Button({ href, children, look, className }: { href: string; children: React.ReactNode; look?: keyof typeof looks; className?: string }) {
  return <Link href={href} className={buttonClass(look, className)}>{children}<Arrow /></Link>
}

export function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="mb-3.5 flex items-center gap-2.5 font-semibold">
      <svg viewBox="0 0 20 20" className="size-4.5 text-brand" aria-hidden="true"><path d="M10 1v18M2.2 5.5l15.6 9M17.8 5.5l-15.6 9" stroke="currentColor" strokeWidth="3.6" /></svg>
      {children}
    </p>
  )
}

/** The path to this page. The last item is the page itself. */
export const Crumbs = ({ items, home = '/' }: { items: [label: string, href?: string][]; home?: string }) => (
  <nav aria-label="Breadcrumb"><ol className="flex flex-wrap items-center gap-x-2 text-[0.95rem]">
    {[['Home', home] as [string, string?], ...items].map(([label, href], i, all) => (
      <li key={label} className="flex min-w-0 items-center gap-2">
        {i > 0 && <Icon name="chevron-right" className="size-3.5 text-body" />}
        {i < all.length - 1 && href ? <Link href={href} className="py-1.5 text-body hover:text-brand-dark hover:underline">{label}</Link> : <span aria-current="page" className="truncate py-1.5 font-semibold">{label}</span>}
      </li>
    ))}
  </ol></nav>
)

/** Top of every page except the homepage: the path, the heading and one line of text. */
export const PageHead = ({ crumbs, title, text, side }: { crumbs: [string, string?][]; title: string; text?: React.ReactNode; side?: React.ReactNode }) => (
  <div className="pt-5"><Crumbs items={crumbs} />
    <div className="mt-2 flex flex-wrap items-end justify-between gap-x-8 gap-y-4"><div><h1 className="page-title">{title}</h1>{text && <div className="mt-2.5 max-w-2xl text-lg text-body">{text}</div>}</div>{side}</div>
  </div>
)
