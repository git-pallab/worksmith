import { ActionForm } from '@/components/app/form'
import { btn, btnQuiet, Card, Chip, Field, input, PageTitle, Who } from '@/components/app/kit'
import { requireAdmin } from '@/lib/auth'
import { fmtDate } from '@/lib/format'
import { userClient } from '@/lib/supabase/server'
import { addStaff, setRole } from '../../actions'

export default async function People() {
  const me = await requireAdmin()
  const { data, error } = await (await userClient()).rpc('list_people')
  if (error) throw new Error(error.message)
  const people = data as { id: string; email: string; full_name: string | null; phone: string | null; role: string; created_at: string }[]
  const roles = [['member', 'Customer'], ['reception', 'Reception'], ['admin', 'Admin']]
  return (
    <>
      <PageTitle sub="Everyone with an account, and what they may do.">People</PageTitle>
      <div className="grid items-start gap-5 xl:grid-cols-[1.75fr_1fr]">
        <Card flush><ul className="divide-y divide-line">{people.map(p => <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"><Who name={p.full_name ?? 'No name yet'} sub={`${p.email}, joined ${fmtDate(p.created_at)}`} />{p.id === me.id ? <Chip>You (Admin)</Chip> : <ActionForm action={setRole} confirm={`Change the role of ${p.email}?`}><input type="hidden" name="id" value={p.id} /><div className="flex gap-2"><select key={p.role} name="role" aria-label={`Role of ${p.email}`} defaultValue={p.role} className={input}>{roles.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select><button className={btnQuiet}>Save</button></div></ActionForm>}</li>)}</ul></Card>
        <Card title="Add staff"><ActionForm action={addStaff} className="grid gap-3"><Field label="Name"><input name="name" maxLength={120} className={input} /></Field><Field label="Email"><input name="email" type="email" className={input} /></Field><Field label="Temporary password (10 or more characters)"><input name="password" type="text" autoComplete="off" className={input} /></Field><Field label="Role"><select name="role" className={input}><option value="reception">Reception</option><option value="admin">Admin</option></select></Field><button className={btn}>Add</button></ActionForm></Card>
      </div>
    </>
  )
}
