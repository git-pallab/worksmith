import { redirect } from 'next/navigation'
import { signOut } from '@/app/customer-actions'
import { AccountNav } from '@/components/app/nav'
import { requireMe } from '@/lib/auth'

export const metadata = { title: 'My Account', robots: { index: false } }

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  // Staff do everything from the staff area.
  if ((await requireMe()).role !== 'member') redirect('/staff/')
  return <div className="min-h-svh bg-mist pb-24 sm:pb-10"><AccountNav signOut={signOut} /><main className="mx-auto w-full max-w-4xl px-4 py-6 sm:py-10">{children}</main></div>
}
