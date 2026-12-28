import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getMe, safeNext } from '@/lib/auth'
import { LoginBox } from '@/components/app/login-box'

export const metadata = { title: 'Sign In', robots: { index: false } }

export default async function Login({ searchParams }: PageProps<'/login'>) {
  const next = safeNext((await searchParams).next)
  const me = await getMe()
  if (me) redirect(me.role === 'member' ? next : '/staff/')
  return (
    <section className="shell max-w-lg py-16 lg:py-24"><div className="bg-white p-6 shadow-lg sm:p-10"><h1 className="mb-2 text-3xl">Sign in</h1><p className="mb-6 text-body">We will give you a one-time code. New here? This also creates your account.</p><LoginBox next={next} /><p className="mt-8 border-t border-black/10 pt-4 text-sm text-body">Work at Worksmith? <Link href="/staff/login/" className="font-semibold text-brand underline">Staff sign in</Link></p></div></section>
  )
}
