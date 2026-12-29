import 'server-only'
import { redirect } from 'next/navigation'
import { cache } from 'react'
import { userClient } from './supabase/server'

export type Role = 'member' | 'reception' | 'admin'
export type Me = { id: string; email: string; role: Role; name: string | null; phone: string | null; billing: { billing_name: string | null; gstin: string | null; billing_address: string | null } }

export const getMe = cache(async (): Promise<Me | null> => {
  const db = await userClient()
  const { data } = await db.auth.getUser()
  if (!data.user) return null
  const { data: p, error } = await db.from('profiles').select('role, full_name, phone, billing_name, gstin, billing_address').eq('id', data.user.id).single()
  if (error) throw new Error('Could not load the profile: ' + error.message)
  return { id: data.user.id, email: data.user.email ?? '', role: p.role, name: p.full_name, phone: p.phone, billing: { billing_name: p.billing_name, gstin: p.gstin, billing_address: p.billing_address } }
})

export async function requireMe(next = '/account/') {
  return (await getMe()) ?? redirect(`/login/?next=${encodeURIComponent(next)}`)
}
export async function requireStaff() {
  const me = await getMe()
  if (!me) redirect('/staff/login/')
  if (me.role === 'member') redirect('/account/')
  return me
}
export async function requireAdmin() {
  const me = await requireStaff()
  if (me.role !== 'admin') redirect('/staff/')
  return me
}

/** Only allow addresses inside this site, so a login link cannot send people elsewhere. */
export const safeNext = (v: unknown, fallback = '/account/') =>
  typeof v === 'string' && /^\/(?![/\\])[\w\-./?=&%]*$/.test(v) ? v : fallback
