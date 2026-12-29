import Link from 'next/link'
import type { Invoice } from '@/lib/billing'
import { fmtDate, money } from '@/lib/format'
import { Badge, Empty } from './kit'

export const invoiceRow = 'id, number, kind, state, issued_on, due_on, buyer_name, buyer_gstin, total_paise, balance_paise'
type Row = Pick<Invoice, 'id' | 'number' | 'kind' | 'state' | 'issued_on' | 'due_on' | 'buyer_name' | 'total_paise' | 'balance_paise'>

export function InvoiceList({ rows, base, empty }: { rows: Row[]; base: string; empty: string }) {
  if (!rows.length) return <Empty>{empty}</Empty>
  return <ul className="space-y-2">{rows.map(i => { const open = i.state === 'due' || i.state === 'overdue'; return (
    <li key={i.id}><Link href={`${base}${i.id}/`} className="flex items-center justify-between gap-4 border border-black/10 bg-white p-4 hover:border-brand"><span className="min-w-0"><span className="block truncate font-semibold">{i.buyer_name}</span><span className="block text-sm text-body">{i.number}</span><span className="text-sm text-body">{fmtDate(i.issued_on)}{open && ` · due ${fmtDate(i.due_on)}`}</span></span>
      <span className="shrink-0 text-right"><Badge value={i.state} /><span className="mt-1.5 block font-semibold">{i.kind === 'credit_note' && '−'}{money(i.total_paise)}</span>{open && i.balance_paise !== i.total_paise && <span className="block text-sm text-body">{money(i.balance_paise)} left</span>}</span></Link></li>) })}</ul>
}
