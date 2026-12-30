import Link from 'next/link'
import { notFound } from 'next/navigation'
import { BillingFields } from '@/components/app/billing-fields'
import { ActionForm } from '@/components/app/form'
import { InvoiceDoc } from '@/components/app/invoice-doc'
import { Badge, btn, btnQuiet, Card, Field, input, Note, PageTitle, textLink } from '@/components/app/kit'
import { PrintButton } from '@/components/app/print-button'
import { requireStaff } from '@/lib/auth'
import { getInvoice } from '@/lib/billing'
import { money } from '@/lib/format'
import { creditInvoice, recordInvoicePayment, refundInvoice, reissueInvoice } from '../../../billing-actions'

const methods = [['upi', 'UPI'], ['bank_transfer', 'Bank transfer'], ['card', 'Card'], ['cash', 'Cash']]
const Methods = ({ name = 'method', extra = [] }: { name?: string; extra?: string[][] }) => <select name={name} className={input}>{[...extra, ...methods].map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>

export default async function InvoicePage({ params }: PageProps<'/staff/invoices/[id]'>) {
  const me = await requireStaff(), found = await getInvoice((await params).id)
  if (!found) notFound()
  const { invoice: i, credits, related } = found, admin = me.role === 'admin', live = i.kind === 'invoice' && !i.replaced_by
  const left = i.total_paise - i.credited_paise, linkId = i.credits_id ?? i.replaced_by, id = <input type="hidden" name="id" value={i.id} />
  return (
    <>
      <div className="print:hidden"><PageTitle path={[['Invoices', '/staff/invoices/']]} sub={i.buyer_name} action={<><Badge value={i.state} /><PrintButton /></>}>{i.number}</PageTitle>
        <p className="mb-5 flex flex-wrap gap-x-5 gap-y-1 font-semibold text-brand-dark empty:hidden [&>a]:underline [&>a]:underline-offset-2">{i.booking_id && <Link href={`/staff/bookings/${i.booking_id}/`}>Open the booking</Link>}{i.membership_id && <Link href={`/staff/memberships/${i.membership_id}/`}>Open the membership</Link>}{linkId && related && <Link href={`/staff/invoices/${linkId}/`}>{i.credits_id ? 'Original invoice' : 'Corrected invoice'} {related.number}</Link>}{credits.map(c => <Link key={c.id} href={`/staff/invoices/${c.id}/`}>Credit note {c.number}</Link>)}</p>
        {live && !i.seller.gstin && <Note className="mb-5">This invoice has no GSTIN for Worksmith because none was set when it was issued. {admin ? <Link href="/staff/settings/" className={textLink}>Add it in Settings</Link> : 'Ask an Admin to add it in Settings.'}</Note>}</div>
      <div className="grid items-start gap-5 xl:grid-cols-[2fr_1fr] print:block">
        <InvoiceDoc {...found} />
        {live && <div className="space-y-5 print:hidden">
          {i.balance_paise > 0 && <Card title="Record a payment"><ActionForm action={recordInvoicePayment} className="grid gap-3">{id}<Field label={`Amount (₹), up to ${money(i.balance_paise)}`}><input key={i.balance_paise} name="amount" inputMode="decimal" defaultValue={i.balance_paise / 100} className={input} /></Field><Field label="Paid by"><select name="method" className={input}>{[...methods, ['tds', 'Tax deducted by the customer (TDS)']].map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></Field><Field label="Reference (optional)"><input name="reference" maxLength={120} className={input} /></Field><button className={btn}>Record payment</button></ActionForm></Card>}
          {admin && i.balance_paise < 0 && <Card title={`Refund ${money(-i.balance_paise)}`}><ActionForm action={refundInvoice} className="grid gap-3">{id}<Field label="Returned by"><Methods /></Field><Field label="Reference (optional)"><input name="reference" maxLength={120} className={input} /></Field><button className={btn}>Record refund</button></ActionForm></Card>}
          {admin && !i.booking_id && left > 0 && <Card title="Credit note"><details><summary className="min-h-11 cursor-pointer py-2 font-semibold">Reduce or cancel this invoice</summary><ActionForm action={creditInvoice} confirm="Issue this credit note? It cannot be undone." className="mt-2 grid gap-3">{id}<Field label={`Amount with GST (₹), up to ${money(left)}`}><input name="amount" inputMode="decimal" className={input} /></Field><Field label="Reason, printed on the credit note"><input name="reason" maxLength={500} className={input} /></Field><Field label="If the customer has overpaid"><Methods name="refund_method" extra={[['', 'Refund later']]} /></Field><button className={btnQuiet}>Issue credit note</button></ActionForm></details></Card>}
          {admin && !credits.length && <Card title="Wrong name or GSTIN?"><details><summary className="min-h-11 cursor-pointer py-2 font-semibold">Issue a corrected invoice</summary><p className="my-2 text-sm text-body">This invoice is credited in full, a new one is issued and any payments move to it.</p><ActionForm action={reissueInvoice} confirm="Replace this invoice with a corrected one?" className="grid gap-3">{id}<BillingFields nameLabel="Name on the invoice" value={{ billing_name: i.buyer_name, gstin: i.buyer_gstin, billing_address: i.buyer_address }} /><button className={btnQuiet}>Issue corrected invoice</button></ActionForm></details></Card>}
        </div>}
      </div>
    </>
  )
}
