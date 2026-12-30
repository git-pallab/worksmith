import Link from 'next/link'
import { answerQuote } from '@/app/customer-actions'
import { ActionForm } from '@/components/app/form'
import { AccountTitle, Badge, btn, btnQuiet, Card, Empty, H2, List, Rows, textLink } from '@/components/app/kit'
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
      <AccountTitle back={['Account', '/account/more/']}>Quotes and tours</AccountTitle>
      <div className="max-w-2xl"><H2 className="mt-1">Quotes</H2>
      {quotes.data.length ? <div className="space-y-4">{quotes.data.map(q => { const t = quoteTotal(q), open = q.status === 'sent' && q.valid_until >= isoDay(); return (
        <Card key={q.id} title={q.ref} action={<Badge value={q.status} />}><p className="mb-3 whitespace-pre-line">{q.description}</p>
          <Rows items={[['Price', `${q.quantity} × ${money(q.unit_price_paise)}${q.period === 'one_time' ? '' : ' per ' + q.period}`], [`GST (${q.gst_percent}%)`, money(t.gst)], ['Total', `${money(t.total)}${q.period === 'one_time' ? '' : ' per ' + q.period}`], ['Valid until', fmtDate(q.valid_until)]]} />
          {open && <ActionForm action={answerQuote} className="mt-4"><input type="hidden" name="id" value={q.id} /><div className="flex gap-3"><button name="answer" value="accept" className={btn}>Accept quote</button><button name="answer" value="decline" className={btnQuiet}>Decline</button></div></ActionForm>}</Card>) })}</div> : <Empty>No quotes yet. <Link href="/get-quote/" className={textLink}>Ask for one</Link></Empty>}
      <H2>Tours</H2>
      {tours.data.length ? <List>{tours.data.map(t => <li key={t.id} className="flex items-center justify-between gap-4 p-4"><span className="font-medium">{t.scheduled_at ? fmtBoth(t.scheduled_at) : `${fmtDate(t.preferred_date)}, ${words(t.preferred_window)} (to be confirmed)`}</span><Badge value={t.status} /></li>)}</List> : <Empty>No tours yet. <Link href="/book-a-tour/" className={textLink}>Book a tour</Link></Empty>}</div>
    </>
  )
}
