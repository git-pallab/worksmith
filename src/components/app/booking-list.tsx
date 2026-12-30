import Link from 'next/link'
import { checkIn } from '@/app/staff/actions'
import { fmtDate, fmtTime, isoDay, money, parseRange } from '@/lib/format'
import { netPaid } from '@/lib/staff'
import { ActionForm } from './form'
import { Badge, btnDark, btnQuiet, Card, Chip, Empty, Table, Who } from './kit'

export const bookingFields = 'id, ref, during, status, amount_paise, checked_in_at, no_show_at, customer_name, space_types(name), booking_items(spaces(name)), payments(kind, amount_paise)'
export type BookingRow = { id: string; ref: string; during: string; status: string; amount_paise: number; checked_in_at: string | null; no_show_at: string | null; customer_name: string; space_types: { name: string }; booking_items: { spaces: { name: string } | null }[]; payments: { kind: string; amount_paise: number }[] }
export const stillDue = (b: Pick<BookingRow, 'status' | 'amount_paise' | 'payments'>) => (b.status === 'confirmed' ? Math.max(0, b.amount_paise - netPaid(b.payments)) : 0)

/** `today` is for the front desk: only the time, and who is late. */
export function BookingTable({ rows, empty, today }: { rows: BookingRow[]; empty: string; today?: boolean }) {
  if (!rows.length) return <Empty bare>{empty}</Empty>
  const now = new Date()
  return (
    <Table label="Bookings" cols={[['Time', 'max-md:w-full max-md:text-body md:whitespace-nowrap'], ['Who', 'max-md:order-first max-md:w-full'], ['Where', 'max-md:text-body'], ['Status', 'max-md:ml-auto'], ['', 'md:text-right max-md:w-full max-md:[&_:is(a,button)]:w-full']]} rows={rows.map(b => {
      const { start, end } = parseRange(b.during), places = b.booking_items.map(i => i.spaces?.name), due = stillDue(b), oneDay = isoDay(start) === isoDay(end)
      const ready = b.status === 'confirmed' && !b.checked_in_at && !b.no_show_at && isoDay(start) <= isoDay(now) && end > now, late = ready && isoDay(start) === isoDay(now) ? Math.floor((+now - +start) / 60000) : 0
      return { key: b.id, cells: [
        today && oneDay ? <strong key="t" className="font-semibold">{fmtTime(start)}<span className="font-normal text-body md:block md:text-sm"> to {fmtTime(end)}</span></strong> : <span key="t">{fmtDate(start)}<span className="text-body md:block md:text-sm"><span className="md:hidden">, </span>{oneDay ? `${fmtTime(start)} to ${fmtTime(end)}` : `to ${fmtDate(end)}`}</span></span>,
        <Who key="w" name={b.customer_name} sub={b.ref} href={`/staff/bookings/${b.id}/`} />,
        <span key="p">{b.booking_items.length ? <>{places.slice(0, 2).join(', ')}{places.length > 2 && ` and ${places.length - 2} more`}</> : b.space_types.name}</span>,
        <span key="s" className="flex flex-wrap items-center gap-1.5">{b.checked_in_at ? <Chip tone="green" icon="check">Checked in</Chip> : b.no_show_at ? <Badge value="no_show" /> : late > 10 ? <Chip tone="amber" icon="clock">{late < 90 ? `${late} min late` : 'Not here yet'}</Chip> : ready ? <Chip tone="blue">Expected</Chip> : <Badge value={b.status} />}{due > 0 && <Chip tone="amber">To collect {money(due)}</Chip>}</span>,
        ready ? <ActionForm key="a" action={checkIn} className="relative z-1"><input type="hidden" name="id" value={b.id} /><button className={btnDark}>Check in<span className="sr-only"> {b.customer_name}</span></button></ActionForm> : <Link key="a" href={`/staff/bookings/${b.id}/`} className={`${btnQuiet} max-md:hidden`}>Open<span className="sr-only"> {b.ref}</span></Link>,
      ] }
    })} />
  )
}
export const BookingList = (p: { rows: BookingRow[]; empty: string }) => p.rows.length ? <Card flush><BookingTable {...p} /></Card> : <Empty>{p.empty}</Empty>
