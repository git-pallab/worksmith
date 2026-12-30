import { ActionForm } from '@/components/app/form'
import { btn, btnQuiet, Card, Field, input, PageTitle } from '@/components/app/kit'
import { requireAdmin } from '@/lib/auth'
import { fmtDate, hourLabel, isoDay } from '@/lib/format'
import { userClient } from '@/lib/supabase/server'
import { addClosure, removeClosure, saveBillingSettings, saveContractTerms, saveSettings } from '../../actions'

export default async function Settings() {
  await requireAdmin()
  const db = await userClient()
  const { data: l, error } = await db.from('locations').select('*').order('slug').limit(1).single()
  if (error) throw new Error(error.message)
  const { data: closures } = await db.from('closures').select('*').gte('day', isoDay()).order('day')
  const hours = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i).map(h => <option key={h} value={h}>{hourLabel(h)}</option>)
  return (
    <>
      <PageTitle sub="Opening hours, tax details, contract terms and holidays.">Settings</PageTitle>
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Card title="Opening hours and tax"><ActionForm action={saveSettings}><input type="hidden" name="id" value={l.id} /><div className="grid gap-4 sm:grid-cols-2">
          <Field label="Opens"><select name="open" defaultValue={parseInt(l.open_time)} className={input}>{hours(0, 22)}</select></Field><Field label="Closes"><select name="close" defaultValue={parseInt(l.close_time)} className={input}>{hours(1, 23)}</select></Field>
          <fieldset className="sm:col-span-2"><legend className="mb-1 text-sm font-semibold">Open for bookings on</legend><div className="flex flex-wrap gap-x-5">{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d, i) => <label key={d} className="flex min-h-11 items-center gap-2"><input type="checkbox" name="days" value={i} defaultChecked={l.open_days.includes(i)} className="size-5 accent-brand" />{d}</label>)}</div></fieldset>
          <Field label="GST (%)"><input name="gst" inputMode="decimal" defaultValue={Number(l.gst_percent)} className={input} /></Field><Field label="Listed prices"><select name="included" defaultValue={l.prices_include_gst ? 'yes' : 'no'} className={input}><option value="yes">Already include GST</option><option value="no">GST is added on top</option></select></Field>
          <Field label="Minutes to pay before a space is released"><input name="hold" type="number" min={5} max={60} defaultValue={l.hold_minutes} className={input} /></Field></div><button className={`${btn} mt-4`}>Save settings</button></ActionForm></Card>
        <Card title="Invoices and GST"><p className="mb-4 text-sm text-body">These details are printed on new invoices. Invoices already issued do not change.</p><ActionForm action={saveBillingSettings} className="grid gap-4 sm:grid-cols-2"><input type="hidden" name="id" value={l.id} />
          <Field label="Legal business name"><input name="legal_name" maxLength={160} defaultValue={l.legal_name ?? ''} placeholder={l.name} className={input} /></Field><Field label="GSTIN"><input name="gstin" maxLength={20} spellCheck={false} defaultValue={l.gstin ?? ''} className={`${input} uppercase`} /></Field>
          <Field label="Address" className="sm:col-span-2"><textarea name="address" rows={2} maxLength={400} defaultValue={l.address} className={input} /></Field>
          <Field label="State (place of supply)"><input name="state_name" maxLength={60} defaultValue={l.state_name} className={input} /></Field><Field label="State code"><input name="state_code" inputMode="numeric" maxLength={2} defaultValue={l.state_code} className={input} /></Field>
          <Field label="Invoice prefix (up to 3 characters)"><input name="prefix" maxLength={3} defaultValue={l.invoice_prefix} className={`${input} uppercase`} /></Field><Field label="SAC code"><input name="sac" inputMode="numeric" maxLength={8} defaultValue={l.sac_code} className={input} /></Field>
          <Field label="Days to pay a membership invoice"><input name="due_days" type="number" min={0} max={90} defaultValue={l.due_days} className={input} /></Field><button className={`${btn} sm:col-span-2 sm:justify-self-start`}>Save invoice details</button></ActionForm></Card>
        <Card title="Contract terms"><ActionForm action={saveContractTerms} className="grid gap-3"><input type="hidden" name="id" value={l.id} /><Field label="Used for new memberships. Contracts already created keep their terms."><textarea name="terms" rows={14} maxLength={20000} defaultValue={l.contract_terms} className={input} /></Field><button className={`${btn} sm:justify-self-start`}>Save terms</button></ActionForm></Card>
        <Card title="Holidays"><ul className="mb-4 divide-y divide-line empty:hidden [&>li]:py-2">{closures?.map(c => <li key={c.day}><ActionForm action={removeClosure}><input type="hidden" name="location" value={l.id} /><input type="hidden" name="day" value={c.day} /><div className="flex items-center justify-between gap-3"><span><strong>{fmtDate(c.day)}</strong>, {c.reason}</span><button className={btnQuiet}>Remove</button></div></ActionForm></li>)}</ul><ActionForm action={addClosure}><input type="hidden" name="location" value={l.id} /><div className="grid items-end gap-3 sm:grid-cols-[1fr_1.5fr_auto]"><Field label="Date"><input name="day" type="date" min={isoDay()} className={input} /></Field><Field label="Reason"><input name="reason" maxLength={120} className={input} /></Field><button className={btn}>Add</button></div></ActionForm><p className="mt-4 text-sm text-body">Bookings already made for a holiday are not cancelled automatically.</p></Card>
      </div>
    </>
  )
}
