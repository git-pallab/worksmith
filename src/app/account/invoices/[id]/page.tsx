import Link from 'next/link'
import { notFound } from 'next/navigation'
import { payInvoiceDemo } from '@/app/customer-actions'
import { ActionForm } from '@/components/app/form'
import { InvoiceDoc } from '@/components/app/invoice-doc'
import { Badge, btn, Card } from '@/components/app/kit'
import { PrintButton } from '@/components/app/print-button'
import { requireMe } from '@/lib/auth'
import { getInvoice } from '@/lib/billing'
import { isDemo } from '@/lib/demo'
import { money } from '@/lib/format'

export default async function InvoicePage({ params }: PageProps<'/account/invoices/[id]'>) {
  const { id } = await params
  await requireMe(`/account/invoices/${id}/`)
  const found = await getInvoice(id)
  if (!found) notFound()
  const i = found.invoice
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden"><Link href="/account/invoices/" className="py-2 font-semibold text-brand">Back to all invoices</Link><span className="flex items-center gap-3"><Badge value={i.state} /><PrintButton /></span></div>
      {i.balance_paise > 0 && <Card className="print:hidden" title={`${money(i.balance_paise)} to pay`}>{isDemo() ? <><p className="mb-4 border-l-4 border-amber-500 bg-amber-50 p-3 text-sm">Demo payment: no money is charged. Razorpay will open here on the live site.</p><ActionForm action={payInvoiceDemo}><input type="hidden" name="id" value={i.id} /><button className={`${btn} w-full sm:w-auto`}>Pay {money(i.balance_paise)}</button></ActionForm></> : <p className="text-body">Online payment is not available yet. Please contact us to pay this invoice.</p>}</Card>}
      <InvoiceDoc {...found} />
    </div>
  )
}
