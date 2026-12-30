import Link from 'next/link'
import type { Invoice } from '@/lib/billing'
import { fmtDate, isoDay, money } from '@/lib/format'
import { Badge, Card, Chip, Empty, Table } from './kit'

export const invoiceRow = 'id, number, kind, state, issued_on, due_on, buyer_name, buyer_gstin, total_paise, balance_paise'
type Row = Pick<Invoice, 'id' | 'number' | 'kind' | 'state' | 'issued_on' | 'due_on' | 'buyer_name' | 'total_paise' | 'balance_paise'>

function State({ i }: { i: Row }) {
  const days = Math.round((Date.parse(i.due_on) - Date.parse(isoDay())) / 864e5), text = (n: number) => `${n} day${n === 1 ? '' : 's'}`
  if (i.state === 'overdue') return <Chip tone="red">{text(-days)} late</Chip>
  if (i.state === 'due') return <Chip tone="blue">{days ? `Due in ${text(days)}` : 'Due today'}</Chip>
  return <Badge value={i.state} />
}

export function InvoiceList({ rows, base, empty, title }: { rows: Row[]; base: string; empty: string; title?: string }) {
  if (!rows.length) return title ? <Card title={title} flush><Empty bare>{empty}</Empty></Card> : <Empty>{empty}</Empty>
  return (
    <Card flush title={title}><Table label="Invoices" cols={[['Invoice', 'md:whitespace-nowrap'], ['Name', 'max-md:w-full max-md:text-body'], ['Issued', 'whitespace-nowrap max-md:hidden'], ['Due', 'whitespace-nowrap max-md:hidden'], ['Amount', 'md:text-right'], ['Status', 'max-md:ml-auto md:text-right']]} rows={rows.map(i => { const open = i.state === 'due' || i.state === 'overdue'; return { key: i.id, cells: [
      <Link key="n" href={`${base}${i.id}/`} className="font-semibold hover:text-brand-dark hover:underline max-md:after:absolute max-md:after:inset-0">{i.number}</Link>, i.buyer_name, fmtDate(i.issued_on), i.kind === 'credit_note' ? '' : fmtDate(i.due_on),
      <span key="a"><strong className="font-semibold tabular-nums">{i.kind === 'credit_note' && '−'}{money(i.total_paise)}</strong>{open && i.balance_paise !== i.total_paise && <span className="block text-sm text-body">{money(i.balance_paise)} left</span>}</span>, <State key="s" i={i} />,
    ] } })} /></Card>
  )
}
