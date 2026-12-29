import 'server-only'
import { cache } from 'react'
import { publicClient } from './supabase/server'

export type SpaceType = { slug: string; name: string; unit: 'hour' | 'day' | 'month'; price_paise: number; min_units: number; pool: string | null; checkout: 'instant' | 'quote' }
export type Hours = { open: number; close: number; openDays: number[]; closures: string[]; holdMinutes: number; gst: { percent: number; included: boolean } }

export async function getBookable() {
  const db = publicClient()
  const [types, loc, closures] = await Promise.all([
    db.from('space_types').select('slug, name, unit, price_paise, min_units, pool, checkout').eq('checkout', 'instant').order('sort'),
    db.from('locations').select('open_time, close_time, open_days, hold_minutes, gst_percent, prices_include_gst').order('slug').limit(1).single(),
    db.from('closures').select('day').gte('day', new Date().toISOString().slice(0, 10)),
  ])
  const error = types.error ?? loc.error ?? closures.error
  if (error) throw new Error('Could not load spaces: ' + error.message)
  const hours: Hours = { open: parseInt(loc.data!.open_time), close: parseInt(loc.data!.close_time), openDays: loc.data!.open_days, closures: closures.data!.map(c => c.day), holdMinutes: loc.data!.hold_minutes, gst: { percent: Number(loc.data!.gst_percent), included: loc.data!.prices_include_gst } }
  return { types: types.data as SpaceType[], hours }
}

export type Prices = { of: Record<string, { paise: number; per: string; min: number }>; gstIncluded: boolean }

/** Prices for the public pages, by space type or plan. Null when unavailable, so pages show no price rather than a wrong one. */
export const getPrices = cache(async (): Promise<Prices | null> => {
  try {
    const db = publicClient()
    const [t, p, l] = await Promise.all([db.from('space_types').select('slug, price_paise, unit, min_units'), db.from('plans').select('slug, price_paise, per'), db.from('locations').select('prices_include_gst').order('slug').limit(1).single()])
    const error = t.error ?? p.error ?? l.error
    if (error) throw error
    return { of: Object.fromEntries([...t.data!.map(x => [x.slug, { paise: x.price_paise, per: x.unit, min: x.min_units }]), ...p.data!.map(x => [x.slug, { paise: x.price_paise, per: x.per.toLowerCase(), min: 1 }])]), gstIncluded: l.data!.prices_include_gst }
  } catch (e) {
    console.error('Prices not loaded:', (e as Error).message)
    return null
  }
})

/** Quotes always add GST; day and hourly prices follow the setting in the staff area. */
export const gstNote = (p: Prices | null) => !p ? '' : p.gstIncluded ? 'Day and hourly prices include GST. Weekly and monthly prices are before GST.' : 'Prices are before GST.'
