import { Footer } from '@/components/footer'
import { Header } from '@/components/header'

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return <><a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:rounded-lg focus:bg-white focus:p-4">Skip to content</a><Header /><main id="main">{children}</main><Footer /></>
}
