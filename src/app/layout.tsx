import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import { siteUrl } from '@/lib/site'
import './globals.css'

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' })

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: 'Worksmith | Coworking Space in Gachibowli, Hyderabad', template: '%s | Worksmith Coworking Space' },
  description: 'Flexible desks, private cabins, meeting rooms and day passes in Gachibowli, Hyderabad. Book a space, request a quote or schedule a tour.',
  openGraph: { type: 'website', siteName: 'Worksmith', locale: 'en_IN', images: ['/images/hero-1.jpg'] },
  twitter: { card: 'summary_large_image' },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en-IN" className={inter.variable}><body>{children}</body></html>
}
