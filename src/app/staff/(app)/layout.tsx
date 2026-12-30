import { signOut } from '@/app/customer-actions'
import { StaffShell, type StaffGroup } from '@/components/app/nav'
import { requireStaff } from '@/lib/auth'
import { getDesk } from '@/lib/desk'
import { getSummary } from '@/lib/staff'

export const metadata = { title: 'Staff', robots: { index: false } }

export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  const me = await requireStaff()
  const [s, desk] = await Promise.all([getSummary(), getDesk()])
  const groups: StaffGroup[] = [
    { links: [{ href: '/staff/', label: 'Today', icon: 'layout-dashboard' }, { href: '/staff/calendar/', label: 'Calendar', icon: 'calendar-days' }, { href: '/staff/floor/', label: 'Floor plan', icon: 'map' }, { href: '/staff/bookings/', label: 'Bookings', icon: 'ticket' }, { href: '/staff/cancellations/', label: 'Booking requests', icon: 'undo-2', count: s.pending_cancellations + desk.pending_changes }] },
    { title: 'Front desk', links: [{ href: '/staff/visitors/', label: 'Visitors', icon: 'user-round-check', count: desk.visitors_expected }, { href: '/staff/tickets/', label: 'Support', icon: 'life-buoy', count: desk.open_tickets }, { href: '/staff/community/', label: 'Community', icon: 'megaphone' }] },
    { title: 'Customers', links: [{ href: '/staff/leads/', label: 'Leads and tours', icon: 'users-round', count: s.new_leads + s.tours_to_confirm, also: '/staff/tours/' }, { href: '/staff/memberships/', label: 'Memberships', icon: 'building-2' }] },
    { title: 'Money', links: [{ href: '/staff/invoices/', label: 'Invoices', icon: 'receipt-indian-rupee', count: s.overdue_invoices }] },
    ...(me.role === 'admin' ? [{ title: 'Manage', links: [{ href: '/staff/reports/', label: 'Reports', icon: 'chart-column' }, { href: '/staff/spaces/', label: 'Spaces & prices', icon: 'armchair' }, { href: '/staff/website/', label: 'Website', icon: 'globe' }, { href: '/staff/people/', label: 'People', icon: 'user-cog' }, { href: '/staff/settings/', label: 'Settings', icon: 'settings' }] } satisfies StaffGroup] : []),
  ]
  return <StaffShell groups={groups} name={me.name ?? me.email} role={me.role === 'admin' ? 'Admin' : 'Reception'} signOut={signOut}>{children}</StaffShell>
}
