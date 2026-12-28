import Link from 'next/link'
import { checkIn } from '@/app/staff/actions'
import { isoDay, money, parseRange, whenText } from '@/lib/format'
import { netPaid } from '@/lib/staff'
import { ActionForm } from './form'
import { Badge, btnQuiet, Empty } from './kit'

export const bookingFields = 'id, ref, during, status, amount_paise, checked_in_at, customer_name, space_types(name), booking_items(spaces(name)), payments(kind, amount_paise)'
export type BookingRow = { id: string; ref: string; during: string; status: string; amount_paise: number; checked_in_at: string | null; customer_name: string; space_types: { name: string }; booking_items: { spaces: { name: string } | null }[]; payments: { kind: string; amount_paise: number }[] }

export function BookingList({ rows, empty }: { rows: BookingRow[]; empty: string }) {
  if (!rows.length) return <Empty>{empty}</Empty>
  const now = new Date()
  return (
    <ul className="space-y-2">{rows.map(b => {
      const { start, end } = parseRange(b.during), places = b.booking_items.map(i => i.spaces?.name)
      const due = b.status === 'confirmed' && netPaid(b.payments) < b.amount_paise
      return (
        <li key={b.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 border border-black/10 bg-white p-4">
          <Link href={`/staff/bookings/${b.id}/`} className="min-w-52 flex-1 hover:text-brand"><span className="block font-semibold">{b.customer_name}</span><span className="block text-sm text-body">{b.space_types.name}: {places.slice(0, 3).join(', ')}{places.length > 3 && ` and ${places.length - 3} more`}</span><span className="text-sm text-body">{whenText(b.during)} · {b.ref}</span></Link>
          <span className="flex items-center gap-2"><Badge value={b.status} />{due && <Badge value="unpaid" />}<span className="font-semibold">{money(b.amount_paise)}</span></span>
          {b.checked_in_at ? <span className="text-sm font-semibold text-green-700">Checked in</span> : b.status === 'confirmed' && isoDay(start) <= isoDay(now) && end > now && <ActionForm action={checkIn}><input type="hidden" name="id" value={b.id} /><button className={btnQuiet}>Check in</button></ActionForm>}
        </li>)
    })}</ul>
  )
}
