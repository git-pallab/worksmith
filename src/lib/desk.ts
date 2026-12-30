import 'server-only'
import { headers } from 'next/headers'
import { cache } from 'react'
import { fmtBoth, fmtTime, isoDay } from './format'
import { userClient } from './supabase/server'

export const ticketCategories = [['internet', 'Internet'], ['cleaning', 'Cleaning'], ['access', 'Access and keys'], ['billing', 'Billing'], ['equipment', 'Equipment and furniture'], ['other', 'Something else']] as const
export const categoryName = (c: string) => ticketCategories.find(([k]) => k === c)?.[1] ?? c

export type Visitor = { id: string; host_name: string; name: string; phone: string | null; purpose: string | null; expected_on: string; expected_at: string | null; arrived_at: string | null; left_at: string | null; cancelled_at: string | null }
export const visitorFields = 'id, host_name, name, phone, purpose, expected_on, expected_at, arrived_at, left_at, cancelled_at'
export const visitorState = (v: Visitor) => v.cancelled_at ? 'cancelled' : v.left_at ? 'left' : v.arrived_at ? (v.expected_on === isoDay() ? 'inside' : 'visited') : v.expected_on < isoDay() ? 'did_not_come' : 'expected'
/** "10:30 AM" from the plain time stored for a visit. */
export const visitTime = (v: Pick<Visitor, 'expected_on' | 'expected_at'>) => v.expected_at && fmtTime(`${v.expected_on}T${v.expected_at}+05:30`)

export type Message = { id: number; from_staff: boolean; internal: boolean; body: string; created_at: string; profiles: { full_name: string | null } | null }
export type Announcement = { id: string; title: string; body: string; audience: string; show_from: string; show_until: string | null }
export type ComingEvent = { id: string; title: string; description: string; place: string; starts_at: string; ends_at: string; seats: number | null; taken: number; mine: number; audience: string; cancelled: boolean }
export const eventTime = (e: { starts_at: string; ends_at: string }) => `${fmtBoth(e.starts_at)} to ${isoDay(e.starts_at) === isoDay(e.ends_at) ? fmtTime(e.ends_at) : fmtBoth(e.ends_at)}`

/** Announcements shown today to the person asking, newest first. */
export async function getAnnouncements(limit = 50): Promise<Announcement[]> {
  const { data, error } = await (await userClient()).from('announcements').select('id, title, body, audience, show_from, show_until').order('show_from', { ascending: false }).order('created_at', { ascending: false }).limit(limit)
  if (error) throw new Error(error.message)
  return data
}

export type Desk = { visitors_expected: number; visitors_inside: number; members_in: number; open_tickets: number; pending_changes: number; desks_free: number }
export const getDesk = cache(async (): Promise<Desk> => {
  const { data, error } = await (await userClient()).rpc('desk_summary')
  if (error) throw new Error(error.message)
  return data
})

/** The full address of a page on this site, as a phone camera needs it. */
export async function fullUrl(path: string) {
  const h = await headers()
  return `${h.get('x-forwarded-proto')?.split(',')[0] ?? 'https'}://${h.get('x-forwarded-host') ?? h.get('host')}${path}`
}
