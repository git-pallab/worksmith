// Checks the Supabase connection without printing any secret. Run: npm run check:db
import { readFileSync } from 'node:fs'
const env = Object.fromEntries(readFileSync(new URL('../.env.local', import.meta.url), 'utf8').split(/\r?\n/)
  .filter(l => /^\s*[A-Z_]+\s*=/.test(l)).map(l => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^["']|["']$/g, '')] }))
for (const [k, v] of Object.entries(env)) console.log(k, k === 'SUPABASE_URL' ? v : v ? `set (${v.length} characters, ${/^sb_secret_/.test(v) ? 'secret key' : /^sb_publishable_/.test(v) ? 'publishable key' : /^eyJ/.test(v) ? 'legacy key, role ' + JSON.parse(Buffer.from(v.split('.')[1], 'base64url')).role : 'other'})` : 'EMPTY')
const key = env.SUPABASE_SECRET_KEY, base = new URL(env.SUPABASE_URL).origin
const headers = { apikey: key, ...(key.startsWith('eyJ') && { authorization: `Bearer ${key}` }) }
const r = await fetch(base + '/rest/v1/', { headers, signal: AbortSignal.timeout(15000) })
const body = await r.json().catch(() => ({}))
console.log('Database API:', r.status, r.ok ? 'tables and functions: ' + (Object.keys(body.paths ?? {}).filter(p => p !== '/').join(', ') || 'none') : body.message ?? '')
const u = await fetch(base + '/auth/v1/admin/users?per_page=1', { headers, signal: AbortSignal.timeout(15000) })
console.log('Auth API:', u.status, 'existing users:', u.ok ? (await u.json()).users.length ? 'yes' : 'none' : 'unknown')
