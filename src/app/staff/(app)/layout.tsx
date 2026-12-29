import { signOut } from '@/app/customer-actions'
import { StaffNav } from '@/components/app/nav'
import { requireStaff } from '@/lib/auth'
import { getDesk } from '@/lib/desk'
import { getSummary } from '@/lib/staff'

export const metadata = { title: 'Staff', robots: { index: false } }

export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  const me = await requireStaff()
  const [s, desk] = await Promise.all([getSummary(), getDesk()])
  const links = [
    { href: '/staff/', label: 'Today' }, { href: '/staff/bookings/', label: 'Bookings' }, { href: '/staff/visitors/', label: 'Visitors', count: desk.visitors_expected }, { href: '/staff/tickets/', label: 'Tickets', count: desk.open_tickets }, { href: '/staff/leads/', label: 'Leads', count: s.new_leads },
    { href: '/staff/tours/', label: 'Tours', count: s.tours_to_confirm }, { href: '/staff/cancellations/', label: 'Cancellations', count: s.pending_cancellations },
    { href: '/staff/memberships/', label: 'Memberships' }, { href: '/staff/invoices/', label: 'Invoices', count: s.overdue_invoices }, { href: '/staff/community/', label: 'Community' },
    ...(me.role === 'admin' ? [{ href: '/staff/website/', label: 'Website' }, { href: '/staff/spaces/', label: 'Spaces & prices' }, { href: '/staff/settings/', label: 'Settings' }, { href: '/staff/people/', label: 'People' }] : []),
  ]
  return <div className="min-h-svh bg-mist lg:flex print:bg-white"><StaffNav links={links} name={me.name ?? me.email} role={me.role === 'admin' ? 'Admin' : 'Reception'} signOut={signOut} /><main className="min-w-0 flex-1 p-4 sm:p-8 print:p-0">{children}</main></div>
}
