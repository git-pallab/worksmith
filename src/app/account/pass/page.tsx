import { Card, PageTitle } from '@/components/app/kit'
import { Qr } from '@/components/app/qr'
import { requireMe } from '@/lib/auth'

export default async function Pass() {
  const me = await requireMe('/account/pass/')
  return <><PageTitle>My pass</PageTitle><Card className="grid max-w-md justify-items-center text-center"><Qr path={`/staff/pass/${me.id}/`} label="Your check-in code" /><p className="mt-4 text-xl font-bold">{me.name ?? me.email}</p>{me.name && <p className="text-body">{me.email}</p>}<p className="mt-4 text-body">Show this code at reception when you arrive. Our team scans it to check you in. Only Worksmith staff can open it.</p></Card></>
}
