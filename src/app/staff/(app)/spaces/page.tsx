import Image from 'next/image'
import Link from 'next/link'
import { ActionForm } from '@/components/app/form'
import { btn, btnDark, btnQuiet, Card, Chip, Field, input, PageTitle, textLink } from '@/components/app/kit'
import { requireAdmin } from '@/lib/auth'
import { getPlanTexts } from '@/lib/content'
import { spaceImage } from '@/lib/spaces'
import { userClient } from '@/lib/supabase/server'
import { savePlan, saveSpace, saveSpaceType } from '../../actions'

type Space = { id: string; name: string; capacity: number; price_paise: number | null; active: boolean; space_type: string }

export default async function Spaces() {
  await requireAdmin()
  const db = await userClient()
  const [types, spaces, plans] = await Promise.all([db.from('space_types').select('*').order('sort'), db.from('spaces').select('*').limit(1000), db.from('plans').select('*').order('per')]), names = await getPlanTexts()
  const error = types.error ?? spaces.error ?? plans.error
  if (error) throw new Error(error.message)
  const of = (slug: string) => (spaces.data as Space[]).filter(s => s.space_type === slug).sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }))
  const check = (name: string, on: boolean, label: string) => <label className="flex min-h-11 items-center gap-2 text-sm font-medium"><input type="checkbox" name={name} defaultChecked={on} className="size-5 accent-brand" />{label}</label>
  return (
    <>
      <PageTitle sub="Changes show on the website right away. Existing bookings keep the price they were made at.">Spaces and prices</PageTitle>
      <div className="space-y-5">{types.data!.map(t => { const list = of(t.slug); return (
        <Card key={t.slug} title={<span className="flex items-center gap-3.5"><Image src={spaceImage(t.slug)} alt="" width={128} height={96} className="h-12 w-16 rounded-lg object-cover" />{t.name}</span>} action={t.active ? <Chip tone="green">On the website</Chip> : <Chip>Hidden</Chip>}>
          <ActionForm action={saveSpaceType}><input type="hidden" name="slug" value={t.slug} /><div className="grid items-end gap-3 sm:grid-cols-4"><Field label={`Price per ${t.unit} (₹)`}><input name="price" inputMode="decimal" defaultValue={t.price_paise / 100} className={input} /></Field>{t.unit === 'hour' ? <Field label="Minimum hours"><input name="min_units" type="number" min={1} max={24} defaultValue={t.min_units} className={input} /></Field> : <input type="hidden" name="min_units" value={t.min_units} />}{check('active', t.active, t.checkout === 'instant' ? 'Bookable online' : 'Offered')}{t.unit === 'hour' && check('included_hours', t.included_hours, 'Members can use included hours')}<button className={btnDark}>Save price</button></div></ActionForm>
          {t.pool ? <p className="mt-4 text-sm text-body">Uses the same desks as Flexible Desks.</p> : t.slug !== 'virtual-office' && <details className="mt-5 border-t border-line pt-3"><summary className="min-h-11 cursor-pointer py-2 font-semibold">{list.filter(s => s.active).length} in use: view, edit or add</summary>
            <ul className="mt-2 space-y-3">{list.map(s => <li key={s.id}><ActionForm action={saveSpace}><input type="hidden" name="id" value={s.id} /><div className="grid grid-cols-2 items-end gap-2 sm:grid-cols-[2fr_1fr_1.4fr_auto_auto]"><input name="name" aria-label="Name" maxLength={80} defaultValue={s.name} className={input} /><input name="capacity" aria-label={`Capacity of ${s.name}`} type="number" min={1} max={500} defaultValue={s.capacity} className={input} /><input name="price" aria-label={`Own price for ${s.name}`} inputMode="decimal" placeholder="Standard price" defaultValue={s.price_paise === null ? '' : s.price_paise / 100} className={input} />{check('active', s.active, 'In use')}<button className={btnQuiet}>Save</button></div></ActionForm></li>)}</ul>
            <ActionForm action={saveSpace} className="mt-5 border-t border-line pt-4"><input type="hidden" name="type" value={t.slug} /><div className="grid items-end gap-2 sm:grid-cols-[2fr_1fr_1.4fr_auto]"><Field label="Add a new one"><input name="name" maxLength={80} placeholder="Name" className={input} /></Field><Field label="Capacity"><input name="capacity" type="number" min={1} max={500} defaultValue={list[0]?.capacity ?? 1} className={input} /></Field><Field label="Own price (optional)"><input name="price" inputMode="decimal" className={input} /></Field><button className={btn}>Add</button></div></ActionForm></details>}
        </Card>) })}
        <Card title="Plans on the Pricing page"><p className="mb-4 text-sm text-body">The {names['day-passes']?.name} uses the Day Passes price above. Names and texts are in <Link href="/staff/website/plans/" className={textLink}>Website</Link>.</p>{plans.data!.map(p => <ActionForm key={p.slug} action={savePlan} className="mb-4"><input type="hidden" name="slug" value={p.slug} /><div className="flex items-end gap-3"><Field label={`${names[p.slug]?.name ?? p.name}, per ${p.per.toLowerCase()} (₹)`}><input name="price" inputMode="decimal" defaultValue={p.price_paise / 100} className={input} /></Field><button className={btnDark}>Save</button></div></ActionForm>)}</Card>
      </div>
    </>
  )
}
