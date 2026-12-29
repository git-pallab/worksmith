import Link from 'next/link'

export const metadata = { title: 'Page not found' }

export default function NotFound() {
  return <main className="mx-auto max-w-lg px-5 py-24 text-center"><h1 className="text-3xl">Page not found</h1><p className="my-5 text-body">This page does not exist, or you do not have access to it.</p><Link href="/" className="inline-block rounded-lg bg-brand px-8 py-4 font-semibold text-white">Go to the homepage</Link></main>
}
