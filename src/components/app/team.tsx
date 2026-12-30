import { addTeamMember, removeTeamMember } from '@/app/customer-actions'
import { ActionForm } from './form'
import { Avatar, btnQuiet, Chip, Field, input } from './kit'

export type TeamMember = { email: string; name: string | null; is_owner: boolean }

export const Team = ({ company, members }: { company: string; members: TeamMember[] }) => (
  <>
    <ul className="mb-5 divide-y divide-line">{members.toSorted((a, b) => Number(b.is_owner) - Number(a.is_owner) || a.email.localeCompare(b.email)).map(m => <li key={m.email} className="flex items-center gap-3 py-2.5"><Avatar name={m.name ?? m.email} /><span className="min-w-0 flex-1"><span className="block truncate font-semibold">{m.name ?? m.email}</span>{m.name && <span className="block truncate text-sm text-body">{m.email}</span>}</span>{m.is_owner ? <Chip>Owner</Chip> : <ActionForm action={removeTeamMember} confirm={`Remove ${m.email} from the team?`}><input type="hidden" name="company" value={company} /><input type="hidden" name="email" value={m.email} /><button className={btnQuiet}>Remove</button></ActionForm>}</li>)}</ul>
    <ActionForm action={addTeamMember} className="grid items-end gap-3 sm:grid-cols-[1fr_1.3fr_auto]"><input type="hidden" name="company" value={company} /><Field label="Name"><input name="name" maxLength={120} className={input} /></Field><Field label="Email"><input name="email" type="email" className={input} /></Field><button className={btnQuiet}>Add</button></ActionForm>
  </>
)
