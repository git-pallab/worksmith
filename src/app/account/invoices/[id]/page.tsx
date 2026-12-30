import { notFound } from 'next/navigation'
import { payInvoiceDemo } from '@/app/customer-actions'
import { ActionForm } from '@/components/app/form'
import { InvoiceDoc } from '@/components/app/invoice-doc'
import { AccountTitle, Badge, btn, Note } from '@/components/app/kit'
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
    <>
      <div className="print:hidden"><AccountTitle back={['Invoices', '/account/invoices/']} here={i.number} action={<Badge value={i.state} />}>{i.kind === 'invoice' ? 'Invoice' : 'Credit note'}</AccountTitle></div>
      {i.balance_paise > 0 && <section className="mb-4 rounded-xl border border-line bg-white p-5 sm:mb-5 print:hidden"><div className="flex flex-wrap items-center justify-between gap-4"><h2 className="text-xl">{money(i.balance_paise)} to pay</h2>{isDemo() && <ActionForm action={payInvoiceDemo} className="max-sm:w-full"><input type="hidden" name="id" value={i.id} /><button className={`${btn} max-sm:w-full`}>Pay {money(i.balance_paise)}</button></ActionForm>}</div>
        {isDemo() ? <Note icon="info" className="mt-4">Demo payment: no money is charged. Razorpay will open here on the live site.</Note> : <p className="mt-2 text-body">Online payment is not available yet. Please contact us to pay this invoice.</p>}</section>}
      <InvoiceDoc {...found} />
      <p className="mt-4 print:hidden"><PrintButton /></p>
    </>
  )
}
