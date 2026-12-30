'use client'

import { blockSpace, unblockSpace } from '@/app/staff/calendar-actions'
import { ActionForm } from './form'
import { btnDark, btnQuiet, Field, input } from './kit'

/** `from` and `to` look like 2027-01-05T14:00, in Indian time. */
export const BlockForm = ({ space, from, to }: { space: string; from: string; to: string }) => (
  <ActionForm key={space + from + to} action={blockSpace} className="space-y-3.5"><input type="hidden" name="space" value={space} />
    <Field label="Why?"><input name="reason" maxLength={120} placeholder="For example, repair or cleaning" className={input} /></Field>
    <Field label="From"><input type="datetime-local" name="from" defaultValue={from} className={input} /></Field><Field label="Until"><input type="datetime-local" name="to" defaultValue={to} className={input} /></Field>
    <p className="text-sm text-body">Nobody can book it during this time. Bookings already made are not cancelled.</p>
    <button className={`${btnDark} w-full`}>Mark as out of use</button></ActionForm>
)
export const UnblockForm = ({ id }: { id: string }) => <ActionForm action={unblockSpace}><input type="hidden" name="id" value={id} /><button className={`${btnQuiet} w-full`}>Back in use now</button></ActionForm>
