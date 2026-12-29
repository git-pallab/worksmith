import { fmtBoth } from '@/lib/format'
import type { Message } from '@/lib/desk'

export const Thread = ({ messages, customer }: { messages: Message[]; customer?: string }) => (
  <ol className="space-y-3">{messages.map(m => {
    // Customers see the team, not individual staff names.
    const who = customer ? (m.profiles?.full_name ?? (m.from_staff ? 'Staff' : customer)) : m.from_staff ? 'Worksmith team' : 'You'
    return <li key={m.id} className={`border p-4 ${m.internal ? 'border-amber-300 bg-amber-50' : m.from_staff ? 'border-black/10 bg-white' : 'border-black/10 bg-black/5'}`}><p className="mb-1 text-sm text-body"><strong className="text-ink">{who}</strong>, {fmtBoth(m.created_at)}{m.internal && ' · Staff note, hidden from the customer'}</p><p className="whitespace-pre-line break-words">{m.body}</p></li>
  })}</ol>
)
