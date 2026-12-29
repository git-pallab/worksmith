import { cancelVisitor } from '@/app/community-actions'
import { visitorArrived, visitorLeft } from '@/app/staff/desk-actions'
import { type Visitor, visitorState, visitTime } from '@/lib/desk'
import { fmtTime } from '@/lib/format'
import { ActionForm } from './form'
import { Badge, btn, btnQuiet, Empty } from './kit'

export function VisitorList({ rows, today, empty }: { rows: Visitor[]; today: boolean; empty: string }) {
  if (!rows.length) return <Empty>{empty}</Empty>
  return (
    <ul className="space-y-2">{rows.map(v => { const state = visitorState(v), hidden = <input type="hidden" name="id" value={v.id} />; return (
      <li key={v.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 border border-black/10 bg-white p-4">
        <span className="min-w-52 flex-1"><span className="block font-semibold">{v.name}</span><span className="block text-sm text-body">To meet {v.host_name}{v.purpose && ` · ${v.purpose}`}</span><span className="text-sm text-body">{[v.arrived_at ? `In ${fmtTime(v.arrived_at)}` : v.expected_at && `Expected ${visitTime(v)}`, v.left_at && `out ${fmtTime(v.left_at)}`].filter(Boolean).join(', ')}{v.phone && <> <a href={`tel:${v.phone}`} className="text-brand">{v.phone}</a></>}</span></span>
        <Badge value={state} />
        {state === 'expected' && <span className="flex flex-wrap gap-2">{today && <ActionForm action={visitorArrived}>{hidden}<button className={btn}>Arrived</button></ActionForm>}<ActionForm action={cancelVisitor} confirm={`Cancel the visit of ${v.name}?`}>{hidden}<button className={btnQuiet}>Cancel</button></ActionForm></span>}
        {state === 'inside' && <ActionForm action={visitorLeft}>{hidden}<button className={btnQuiet}>Left</button></ActionForm>}
      </li>) })}</ul>
  )
}
