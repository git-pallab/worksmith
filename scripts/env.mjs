import { readFileSync } from 'node:fs'
import pg from 'pg'

export function loadEnv() {
  const text = readFileSync(new URL('../.env.local', import.meta.url), 'utf8')
  return Object.fromEntries(text.split(/\r?\n/).filter(l => /^\s*[A-Z_]+\s*=/.test(l)).map(l => {
    const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^["']|["']$/g, '')]
  }))
}
export async function connect(env) {
  if (!env.SUPABASE_DB_URL) throw new Error('SUPABASE_DB_URL is missing from .env.local')
  const url = new URL(env.SUPABASE_DB_URL), ref = new URL(env.SUPABASE_URL).hostname.split('.')[0]
  // Never touch a database that belongs to a different project than the website uses.
  if (!(url.username + '.' + url.hostname).includes(ref)) throw new Error(`SUPABASE_DB_URL is for a different project than SUPABASE_URL (${ref}).`)
  url.search = ''
  // Encrypted. Supabase signs this certificate itself, so it is not in Node's trusted list.
  const db = new pg.Client({ connectionString: url.href, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 15000 })
  await db.connect()
  return db
}
