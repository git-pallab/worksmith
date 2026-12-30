import { memberCheckIn } from '@/app/staff/desk-actions'
import { fmtTime } from '@/lib/format'
import { ActionForm } from './form'
import { btnDark, Chip } from './kit'

export const MemberCheckIn = ({ company, email, at }: { company: string; email: string; at: string | null }) =>
  at ? <Chip tone="green" icon="check">Checked in {fmtTime(at)}</Chip>
    : <ActionForm action={memberCheckIn}><input type="hidden" name="company" value={company} /><input type="hidden" name="email" value={email} /><button className={btnDark}>Check in</button></ActionForm>
