import { memberCheckIn } from '@/app/staff/desk-actions'
import { fmtTime } from '@/lib/format'
import { ActionForm } from './form'
import { btn } from './kit'

export const MemberCheckIn = ({ company, email, at }: { company: string; email: string; at: string | null }) =>
  at ? <span className="font-semibold text-green-700">Checked in {fmtTime(at)}</span>
    : <ActionForm action={memberCheckIn}><input type="hidden" name="company" value={company} /><input type="hidden" name="email" value={email} /><button className={btn}>Check in</button></ActionForm>
