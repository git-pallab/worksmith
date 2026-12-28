import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' })

export const metadata: Metadata = {
  metadataBase: new URL('https://worksmith.in'),
  title: { default: 'Worksmith | Coworking Space in Gachibowli, Hyderabad', template: '%s | Worksmith Coworking Space' },
  description: 'Flexible desks, private cabins, meeting rooms and day passes in Gachibowli, Hyderabad. Book a space, request a quote or schedule a tour.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en-IN" className={inter.variable}><body>{children}</body></html>
}
