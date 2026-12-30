import { cancelVisitor } from '@/app/community-actions'
import { visitorArrived, visitorLeft } from '@/app/staff/desk-actions'
import { type Visitor, visitorState, visitTime } from '@/lib/desk'
import { fmtTime } from '@/lib/format'
import { ActionForm } from './form'
import { Avatar, Badge, btnDark, btnQuiet, Empty } from './kit'

/** Visitor rows for the front desk. Put them inside a flush Card. `short` is the small version on Today. */
export function VisitorRows({ rows, today, empty, short }: { rows: Visitor[]; today: boolean; empty: string; short?: boolean }) {
  if (!rows.length) return <Empty bare>{empty}</Empty>
  return (
    <ul className="divide-y divide-line border-t border-line">{rows.map(v => { const state = visitorState(v), hidden = <input type="hidden" name="id" value={v.id} />, times = [v.arrived_at ? `In ${fmtTime(v.arrived_at)}` : v.expected_at && `Expected ${visitTime(v)}`, v.left_at && `out ${fmtTime(v.left_at)}`].filter(Boolean).join(', '); return (
      <li key={v.id} className="flex flex-wrap items-center gap-x-4 gap-y-2.5 px-5 py-3">
        <Avatar name={v.name} />
        <span className="min-w-36 flex-1"><span className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-semibold">{v.name}<Badge value={state} /></span><span className="block text-sm text-body">To meet {v.host_name}{!short && v.purpose && `, ${v.purpose}`}</span><span className="text-sm text-body">{times}{!short && v.phone && <>{times && ', '}<a href={`tel:${v.phone}`} className="font-semibold text-brand-dark hover:underline">{v.phone}</a></>}</span></span>
        {state === 'expected' && <span className="flex flex-wrap gap-2">{today && <ActionForm action={visitorArrived}>{hidden}<button className={btnDark}>Arrived</button></ActionForm>}{!short && <ActionForm action={cancelVisitor} confirm={`Cancel the visit of ${v.name}?`}>{hidden}<button className={btnQuiet}>Cancel</button></ActionForm>}</span>}
        {state === 'inside' && <ActionForm action={visitorLeft}>{hidden}<button className={btnQuiet}>Left</button></ActionForm>}
      </li>) })}</ul>
  )
}
