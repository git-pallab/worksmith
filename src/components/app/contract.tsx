import { spaceNames, type Membership } from '@/lib/billing'
import { fmtBoth, fmtDate, isoDay, money } from '@/lib/format'
import { Bar, Card, Rows } from './kit'

/** `badge` says how the contract stands. The bar shows how far a running term is. */
export function Contract({ m, badge }: { m: Membership; badge?: React.ReactNode }) {
  const total = m.quantity * m.price_paise
  const day = 864e5, from = Date.parse(m.start_date), all = Math.round((Date.parse(m.end_date) - from) / day) + 1, gone = Math.round((Date.parse(isoDay()) - from) / day)
  return (
    <Card title={`Contract ${m.ref}`} action={badge}>
      <Rows items={[['Customer', m.companies.name], ['Covers', m.description], ['Spaces', spaceNames(m)], ['Term', `${fmtDate(m.start_date)} to ${fmtDate(m.end_date)}`], ['Monthly fee', `${m.quantity > 1 ? `${m.quantity} × ${money(m.price_paise)} = ` : ''}${money(total)} + GST`],
        ['New monthly fee', m.new_price_paise !== null && `${money(m.quantity * m.new_price_paise)} + GST from ${fmtDate(m.new_price_from!)}`], ['Included room hours', m.room_hours > 0 && `${m.room_hours} every month`], ['Refundable deposit', m.deposit_paise > 0 && money(m.deposit_paise)],
        ['Accepted', m.accepted_at && `${m.accepted_name}, ${fmtBoth(m.accepted_at)}`]].map(([k, v]) => [k, v || null] as [string, React.ReactNode])} />
      {m.status === 'active' && gone >= 0 && gone < all && <div className="mt-3"><p className="mb-2 flex justify-between gap-3 text-[0.95rem]"><span>Term</span><strong>{all - gone} days left</strong></p><Bar left={gone} of={all} label={`${gone} of ${all} days have passed`} /></div>}
      <details className="mt-4" open={m.status === 'sent'}><summary className="min-h-11 cursor-pointer py-2 font-semibold">Terms</summary><p className="max-h-96 overflow-y-auto rounded-lg border border-line bg-mist p-4 text-sm leading-6 whitespace-pre-line">{m.terms}</p></details>
    </Card>
  )
}
