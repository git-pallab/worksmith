import { updateTour } from '@/app/staff/actions'
import { isoDay } from '@/lib/format'
import { ActionForm } from './form'
import { btnDark, btnQuiet, Field, input } from './kit'

const hour = { morning: '10:00', afternoon: '13:00', evening: '16:00' }

export function TourForm({ tour }: { tour: { id: string; status: string; scheduled_at: string | null; preferred_date: string; preferred_window: keyof typeof hour } }) {
  if (!['requested', 'confirmed'].includes(tour.status)) return null
  const time = tour.scheduled_at && new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }).format(new Date(tour.scheduled_at))
  return (
    <ActionForm action={updateTour}><input type="hidden" name="id" value={tour.id} />
      <div className="flex flex-wrap items-end gap-2"><Field label="Date and time"><input name="at" type="datetime-local" key={tour.scheduled_at} defaultValue={tour.scheduled_at ? `${isoDay(tour.scheduled_at)}T${time}` : `${tour.preferred_date}T${hour[tour.preferred_window]}`} className={input} /></Field>
        <button name="status" value="confirmed" className={tour.status === 'confirmed' ? btnQuiet : btnDark}>{tour.status === 'confirmed' ? 'Change time' : 'Confirm'}</button>
        {tour.status === 'confirmed' && <><button name="status" value="completed" className={btnQuiet}>Visited</button><button name="status" value="no_show" className={btnQuiet}>No-show</button></>}
        <button name="status" value="cancelled" className={btnQuiet}>Cancel tour</button></div></ActionForm>
  )
}
