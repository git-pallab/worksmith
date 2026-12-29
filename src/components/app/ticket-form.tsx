import { openTicket } from '@/app/community-actions'
import { ticketCategories } from '@/lib/desk'
import { ActionForm } from './form'
import { btn, Field, input } from './kit'

export const TicketForm = ({ staff = false }: { staff?: boolean }) => (
  <ActionForm action={openTicket} className="grid gap-4">{staff && <input type="hidden" name="area" value="staff" />}
    <Field label="What is it about?"><select name="category" className={input}>{ticketCategories.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></Field>
    <Field label="Subject"><input name="subject" maxLength={160} className={input} /></Field>
    <Field label="What is the problem?"><textarea name="body" rows={4} maxLength={4000} className={input} /></Field><button className={btn}>{staff ? 'Create ticket' : 'Send'}</button></ActionForm>
)
