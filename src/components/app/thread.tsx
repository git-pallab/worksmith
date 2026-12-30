import { fmtBoth } from '@/lib/format'
import type { Message } from '@/lib/desk'

/** `customer` is set on the staff side, where staff messages are "ours" and stand on the right. */
export const Thread = ({ messages, customer }: { messages: Message[]; customer?: string }) => (
  <ol className="space-y-4">{messages.map(m => {
    // Customers see the team, not individual staff names.
    const who = customer ? (m.profiles?.full_name ?? (m.from_staff ? 'Staff' : customer)) : m.from_staff ? 'Worksmith team' : 'You', ours = m.from_staff === !!customer
    return (
      <li key={m.id} className={m.internal ? '' : `w-fit max-w-[88%] sm:max-w-[80%] ${ours ? 'ml-auto' : ''}`}>
        <div className={`rounded-xl border px-4 py-3 ${m.internal ? 'border-dashed border-warn/40 bg-warn-soft' : ours ? 'border-brand/15 bg-tint' : 'border-line bg-white'}`}>{m.internal && <p className="mb-0.5 text-sm font-semibold text-warn">Staff note, hidden from the customer</p>}<p className="whitespace-pre-line wrap-anywhere">{m.body}</p></div>
        <p className={`mt-1 px-1 text-sm text-body ${ours && !m.internal ? 'text-right' : ''}`}>{who}, {fmtBoth(m.created_at)}</p>
      </li>)
  })}</ol>
)
