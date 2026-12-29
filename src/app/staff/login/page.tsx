import Link from 'next/link'
import { ActionForm } from '@/components/app/form'
import { btn, Field, input } from '@/components/app/kit'
import { staffSignIn } from '../actions'

export const metadata = { title: 'Staff Sign In', robots: { index: false } }

export default async function StaffLogin({ searchParams }: PageProps<'/staff/login'>) {
  const { next } = await searchParams
  return (
    <main className="grid min-h-svh place-items-center bg-night p-4"><div className="w-full max-w-md rounded-2xl bg-white p-7 sm:p-10">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo.svg" alt="Worksmith" width={220} height={38} className="mb-8" /><h1 className="mb-6 text-2xl">Staff sign in</h1>
      <ActionForm action={staffSignIn} className="grid gap-4">{typeof next === 'string' && <input type="hidden" name="next" value={next} />}<Field label="Email"><input name="email" type="email" autoComplete="username" required className={input} /></Field><Field label="Password"><input name="password" type="password" autoComplete="current-password" required className={input} /></Field><button className={`${btn} w-full`}>Sign in</button></ActionForm>
      <p className="mt-6 text-sm text-body">Not staff? <Link href="/login/" className="font-semibold text-brand underline">Customer sign in</Link></p>
    </div></main>
  )
}
