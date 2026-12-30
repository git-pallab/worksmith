import { StaffBooking } from '@/components/app/staff-booking'
import { PageTitle } from '@/components/app/kit'
import { requireStaff } from '@/lib/auth'
import { getBookable } from '@/lib/catalog'

export default async function New() {
  await requireStaff()
  return <><PageTitle path={[['Bookings', '/staff/bookings/']]} sub="For people at the desk or on the phone.">New booking</PageTitle><StaffBooking {...await getBookable()} /></>
}
