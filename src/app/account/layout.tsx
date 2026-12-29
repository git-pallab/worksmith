import { redirect } from 'next/navigation'
import { signOut } from '@/app/customer-actions'
import { AccountNav } from '@/components/app/nav'
import { getMe } from '@/lib/auth'

export const metadata = { title: 'My Account', robots: { index: false } }

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  // Signed-out visitors are sent to sign in by each page, which knows where to bring them back to.
  const me = await getMe()
  // Staff do everything from the staff area.
  if (me && me.role !== 'member') redirect('/staff/')
  return <div className="min-h-svh bg-mist pb-24 sm:pb-10 print:bg-white print:p-0"><AccountNav signOut={signOut} /><main className="mx-auto w-full max-w-4xl px-4 py-6 sm:py-10 print:max-w-none print:p-0">{children}</main></div>
}
