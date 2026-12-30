import type { Invoice, InvoicePayment } from '@/lib/billing'
import { getContact } from '@/lib/content'
import { isDemo } from '@/lib/demo'
import { exact, fmtDate, payMethod } from '@/lib/format'

type Related = { number: string; issued_on: string } | null
type Credit = { id: string; number: string; total_paise: number }

/** The printable document. Seller and buyer details come from the invoice itself, exactly as they were when it was issued. */
export async function InvoiceDoc({ invoice: i, credits, payments, related }: { invoice: Invoice; credits: Credit[]; payments: InvoicePayment[]; related: Related }) {
  const site = await getContact()
  const credit = i.kind === 'credit_note', half = Number(i.gst_percent) / 2
  const title = credit ? 'Credit Note' : i.seller.gstin ? 'Tax Invoice' : 'Invoice'
  const facts: [string, React.ReactNode][] = [
    [credit ? 'Credit note no.' : 'Invoice no.', i.number], ['Date', fmtDate(i.issued_on)],
    ...(credit ? [['Against invoice', related && `${related.number}, ${fmtDate(related.issued_on)}`] as [string, React.ReactNode]] : [['Due date', fmtDate(i.due_on)] as [string, React.ReactNode]]),
    ['Place of supply', `${i.seller.state} (${i.seller.state_code})`], ['Reverse charge', 'No'],
  ]
  const sums: [string, number, boolean?][] = [
    ['Taxable value', i.net_paise], [`CGST ${half}%`, i.cgst_paise], [`SGST ${half}%`, i.sgst_paise], ['Total', i.total_paise, true],
    ...credits.map(c => [`Credit note ${c.number}`, -c.total_paise] as [string, number]),
    ...payments.map(p => [`${p.kind === 'refund' ? 'Refunded' : 'Paid'}, ${fmtDate(p.created_at)} (${payMethod(p.method)})`, p.kind === 'refund' ? p.amount_paise : -p.amount_paise] as [string, number]),
    ...(credit ? [] : [[i.balance_paise < 0 ? 'To be refunded' : 'Balance due', Math.abs(i.balance_paise), true] as [string, number, boolean]]),
  ]
  return (
    <article className="rounded-xl border border-line bg-white p-5 text-sm sm:p-10 print:rounded-none print:border-0 print:p-0" aria-label={`${title} ${i.number}`}>
      {isDemo() && <p className="mb-6 rounded-lg border-2 border-dashed border-amber-500 p-2 text-center font-semibold text-amber-800">SAMPLE from the demo. Not valid for tax.</p>}
      <header className="flex flex-col items-start justify-between gap-6 border-b-3 sm:flex-row print:flex-row border-brand pb-6">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <div className="max-w-xs min-w-0"><img src="/logo.svg" alt="Worksmith" width={176} height={31} className="mb-4 h-auto w-44" /><p className="font-semibold">{i.seller.name}</p><p className="text-body">{i.seller.address}</p><p className="text-body">{site.phone} · {site.email}</p>{i.seller.gstin && <p className="mt-1">GSTIN: <strong>{i.seller.gstin}</strong></p>}</div>
        <div className="shrink-0"><h2 className="mb-3 text-2xl sm:text-right">{title}</h2><dl className="grid grid-cols-[auto_auto] gap-x-5 gap-y-1">{facts.filter(([, v]) => v).map(([k, v]) => <div key={k} className="contents"><dt className="text-body">{k}</dt><dd className="font-medium sm:text-right">{v}</dd></div>)}</dl></div>
      </header>
      <section className="py-6"><h2 className="mb-1 text-xs font-semibold tracking-wide text-body uppercase">{credit ? 'Credit to' : 'Bill to'}</h2><p className="text-base font-semibold">{i.buyer_name}</p>{i.buyer_address && <p className="whitespace-pre-line text-body">{i.buyer_address}</p>}{i.buyer_email && <p className="text-body">{i.buyer_email}</p>}{i.buyer_gstin && <p className="mt-1">GSTIN: <strong>{i.buyer_gstin}</strong></p>}</section>
      <table className="w-full border-y border-black/15"><thead><tr className="bg-mist text-left"><th className="p-2 sm:p-3">Description</th><th className="hidden p-3 sm:table-cell print:table-cell">SAC</th><th className="p-2 text-right sm:p-3">Qty</th><th className="p-2 text-right sm:p-3">Amount</th></tr></thead>
        <tbody>{i.lines.map((l, n) => <tr key={n} className="border-t border-black/10 align-top"><td className="p-2 sm:p-3">{l.description}<span className="block text-xs text-body sm:hidden print:hidden">SAC {l.sac}</span></td><td className="hidden p-3 sm:table-cell print:table-cell">{l.sac}</td><td className="p-2 text-right tabular-nums sm:p-3">{l.quantity}</td><td className="p-2 text-right whitespace-nowrap tabular-nums sm:p-3">{exact(l.net_paise)}</td></tr>)}</tbody></table>
      <dl className="mt-4 ml-auto max-w-sm">{sums.map(([k, v, bold], n) => <div key={n} className={`flex justify-between gap-6 px-2 py-1.5 sm:px-3 ${bold ? 'border-t border-black/15 text-base font-bold' : ''}`}><dt>{k}</dt><dd className="whitespace-nowrap tabular-nums">{exact(v)}</dd></div>)}</dl>
      {i.reason && <p className="mt-6"><strong>{credit ? 'Reason' : 'Note'}:</strong> {i.reason}</p>}
      {i.replaced_by && related && <p className="mt-6 font-semibold text-brand">Replaced by {related.number}.</p>}
      <p className="mt-8 border-t border-black/10 pt-4 text-xs text-body">This document was issued electronically and needs no signature.</p>
    </article>
  )
}
