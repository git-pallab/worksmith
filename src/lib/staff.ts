import 'server-only'
import { cache } from 'react'
import { userClient } from './supabase/server'

export type Summary = { bookings_today: number; checked_in: number; new_leads: number; tours_to_confirm: number; pending_cancellations: number; overdue_invoices: number; memberships_ending: number; occupancy: { name: string; total: number; booked: number }[]; month_revenue_paise: number | null; leads_by_status: Record<string, number> | null }

export const getSummary = cache(async (): Promise<Summary> => {
  const { data, error } = await (await userClient()).rpc('staff_summary')
  if (error) throw new Error(error.message)
  return data
})

export type Payment = { id: string; kind: string; method: string; amount_paise: number; reference: string | null; created_at: string }
export const netPaid = (p: { kind: string; amount_paise: number }[]) => p.reduce((n, x) => n + (x.kind === 'refund' ? -x.amount_paise : x.amount_paise), 0)
export const leadStatuses = ['new', 'contacted', 'tour_scheduled', 'quote_sent', 'won', 'lost']

/** Start and end of an Indian calendar day as a Postgres range. */
export const dayRange = (d: string) => `[${d}T00:00:00+05:30,${d}T23:59:59+05:30]`
