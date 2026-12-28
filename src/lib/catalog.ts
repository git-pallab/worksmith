import 'server-only'
import { publicClient } from './supabase/server'

export type SpaceType = { slug: string; name: string; unit: 'hour' | 'day' | 'month'; price_paise: number; min_units: number; pool: string | null; checkout: 'instant' | 'quote' }
export type Hours = { open: number; close: number; openDays: number[]; closures: string[] }

export async function getBookable() {
  const db = publicClient()
  const [types, loc, closures] = await Promise.all([
    db.from('space_types').select('slug, name, unit, price_paise, min_units, pool, checkout').eq('checkout', 'instant').order('sort'),
    db.from('locations').select('open_time, close_time, open_days').order('slug').limit(1).single(),
    db.from('closures').select('day').gte('day', new Date().toISOString().slice(0, 10)),
  ])
  const error = types.error ?? loc.error ?? closures.error
  if (error) throw new Error('Could not load spaces: ' + error.message)
  const hours: Hours = { open: parseInt(loc.data!.open_time), close: parseInt(loc.data!.close_time), openDays: loc.data!.open_days, closures: closures.data!.map(c => c.day) }
  return { types: types.data as SpaceType[], hours }
}

/** Prices for the public pages, by space type or plan. Null when unavailable, so pages show no price rather than a wrong one. */
export async function getPrices(): Promise<Record<string, number> | null> {
  try {
    const db = publicClient()
    const [t, p] = await Promise.all([db.from('space_types').select('slug, price_paise, checkout'), db.from('plans').select('slug, price_paise')])
    if (t.error ?? p.error) throw t.error ?? p.error
    return Object.fromEntries([...t.data!.filter(x => x.checkout === 'instant'), ...p.data!].map(x => [x.slug, x.price_paise]))
  } catch (e) {
    console.error('Prices not loaded:', (e as Error).message)
    return null
  }
}
