import { StaffBooking } from '@/components/app/staff-booking'
import { PageTitle } from '@/components/app/kit'
import { requireStaff } from '@/lib/auth'
import { getBookable } from '@/lib/catalog'

export default async function New() {
  await requireStaff()
  return <><PageTitle>New booking</PageTitle><StaffBooking {...await getBookable()} /></>
}
