import { ActionForm } from '@/components/app/form'
import { btn, btnQuiet, Card, Field, input, PageTitle } from '@/components/app/kit'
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
      <PageTitle>People</PageTitle>
      <div className="grid items-start gap-5 xl:grid-cols-[2fr_1fr]">
        <ul className="space-y-2">{people.map(p => <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 border border-black/10 bg-white p-4"><span><span className="block font-semibold">{p.full_name ?? 'No name yet'}</span><span className="text-sm text-body">{p.email} · joined {fmtDate(p.created_at)}</span></span>{p.id === me.id ? <span className="text-sm font-semibold">You (Admin)</span> : <ActionForm action={setRole} confirm={`Change the role of ${p.email}?`}><input type="hidden" name="id" value={p.id} /><div className="flex gap-2"><select key={p.role} name="role" aria-label={`Role of ${p.email}`} defaultValue={p.role} className={input}>{roles.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select><button className={btnQuiet}>Save</button></div></ActionForm>}</li>)}</ul>
        <Card title="Add staff"><ActionForm action={addStaff} className="grid gap-3"><Field label="Name"><input name="name" maxLength={120} className={input} /></Field><Field label="Email"><input name="email" type="email" className={input} /></Field><Field label="Temporary password (10 or more characters)"><input name="password" type="text" autoComplete="off" className={input} /></Field><Field label="Role"><select name="role" className={input}><option value="reception">Reception</option><option value="admin">Admin</option></select></Field><button className={btn}>Add</button></ActionForm></Card>
      </div>
    </>
  )
}
