'use client'

import { site } from '@/lib/site'

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <main className="mx-auto max-w-lg px-5 py-24 text-center"><h1 className="text-3xl">Something went wrong</h1><p className="my-5 text-body">Please try again. If it keeps happening, call us on <a href={site.phoneHref} className="font-semibold text-brand">{site.phone}</a>.</p><button onClick={reset} className="bg-brand px-8 py-4 font-semibold text-white">Try again</button></main>
}
