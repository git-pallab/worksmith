import { btn, Field, input } from '@/components/app/kit'

export const metadata = { title: 'Private Demo', robots: { index: false } }

export default async function Demo({ searchParams }: PageProps<'/demo'>) {
  const { next, wrong } = await searchParams
  return (
    <main className="grid min-h-svh place-items-center bg-night p-4"><div className="w-full max-w-md rounded-2xl bg-white p-7 sm:p-10">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo.svg" alt="Worksmith" width={220} height={38} className="mb-8" /><h1 className="mb-3 text-2xl">Private demo</h1><p className="mb-6 text-body">Enter the passcode you were given. This device then stays open for 30 days.</p>
      <form method="post" action="/demo/open/" className="grid gap-4">{typeof next === 'string' && <input type="hidden" name="next" value={next} />}{wrong && <p role="alert" className="text-sm font-medium text-brand">That passcode is not right. Please check it and try again.</p>}<Field label="Passcode"><input name="passcode" required autoFocus autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={100} className={input} /></Field><button className={btn}>Open the demo</button></form>
    </div></main>
  )
}
