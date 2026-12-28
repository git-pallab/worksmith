import Link from 'next/link'
import { answerQuote } from '@/app/customer-actions'
import { ActionForm } from '@/components/app/form'
import { Badge, btn, btnQuiet, Card, Empty, PageTitle, Rows } from '@/components/app/kit'
import { quoteTotal } from '@/lib/quote'
import { requireMe } from '@/lib/auth'
import { fmtBoth, fmtDate, isoDay, money, words } from '@/lib/format'
import { userClient } from '@/lib/supabase/server'

export default async function Quotes() {
  await requireMe('/account/quotes/')
  const db = await userClient()
  const [quotes, tours] = await Promise.all([db.from('quotes').select('*').order('created_at', { ascending: false }), db.from('tours').select('*').order('created_at', { ascending: false })])
  if (quotes.error ?? tours.error) throw new Error((quotes.error ?? tours.error)!.message)
  return (
    <>
      <PageTitle>Quotes and tours</PageTitle>
      <h2 className="mb-3 text-lg">Quotes</h2>
      {quotes.data.length ? <div className="space-y-4">{quotes.data.map(q => { const t = quoteTotal(q), open = q.status === 'sent' && q.valid_until >= isoDay(); return (
        <Card key={q.id} title={<span className="flex justify-between">{q.ref}<Badge value={q.status} /></span>}><p className="mb-3 whitespace-pre-line">{q.description}</p>
          <Rows items={[['Price', `${q.quantity} × ${money(q.unit_price_paise)}${q.period === 'one_time' ? '' : ' per ' + q.period}`], [`GST (${q.gst_percent}%)`, money(t.gst)], ['Total', `${money(t.total)}${q.period === 'one_time' ? '' : ' per ' + q.period}`], ['Valid until', fmtDate(q.valid_until)]]} />
          {open && <ActionForm action={answerQuote} className="mt-4"><input type="hidden" name="id" value={q.id} /><div className="flex gap-3"><button name="answer" value="accept" className={btn}>Accept quote</button><button name="answer" value="decline" className={btnQuiet}>Decline</button></div></ActionForm>}</Card>) })}</div> : <Empty>No quotes yet. <Link href="/get-quote/" className="font-semibold text-brand underline">Ask for one</Link></Empty>}
      <h2 className="mt-8 mb-3 text-lg">Tours</h2>
      {tours.data.length ? <ul className="space-y-3">{tours.data.map(t => <li key={t.id} className="flex items-center justify-between gap-4 border border-black/10 bg-white p-4"><span>{t.scheduled_at ? fmtBoth(t.scheduled_at) : `${fmtDate(t.preferred_date)}, ${words(t.preferred_window)} (to be confirmed)`}</span><Badge value={t.status} /></li>)}</ul> : <Empty>No tours yet. <Link href="/book-a-tour/" className="font-semibold text-brand underline">Book a tour</Link></Empty>}
    </>
  )
}
