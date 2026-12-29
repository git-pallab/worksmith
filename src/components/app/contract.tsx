import { spaceNames, type Membership } from '@/lib/billing'
import { fmtBoth, fmtDate, money } from '@/lib/format'
import { Card, Rows } from './kit'

export function Contract({ m }: { m: Membership }) {
  const total = m.quantity * m.price_paise
  return (
    <Card title={`Contract ${m.ref}`}>
      <Rows items={[['Customer', m.companies.name], ['Covers', m.description], ['Spaces', spaceNames(m)], ['Term', `${fmtDate(m.start_date)} to ${fmtDate(m.end_date)}`], ['Monthly fee', `${m.quantity > 1 ? `${m.quantity} × ${money(m.price_paise)} = ` : ''}${money(total)} + GST`],
        ['New monthly fee', m.new_price_paise !== null && `${money(m.quantity * m.new_price_paise)} + GST from ${fmtDate(m.new_price_from!)}`], ['Included room hours', m.room_hours > 0 && `${m.room_hours} every month`], ['Refundable deposit', m.deposit_paise > 0 && money(m.deposit_paise)],
        ['Accepted', m.accepted_at && `${m.accepted_name}, ${fmtBoth(m.accepted_at)}`]].map(([k, v]) => [k, v || null] as [string, React.ReactNode])} />
      <details className="mt-4" open={m.status === 'sent'}><summary className="min-h-11 cursor-pointer py-2 font-semibold">Terms</summary><p className="max-h-96 overflow-y-auto border border-black/10 bg-mist p-4 text-sm leading-6 whitespace-pre-line">{m.terms}</p></details>
    </Card>
  )
}
