// Local stand-in for the one Supabase call Phase 1 makes, so forms can be tried
// without a Supabase project. Data is in memory and is lost on exit.
// Run: npm run dev:db   View saved leads: http://127.0.0.1:54399/leads
import { createServer } from 'node:http'
import { createDb } from '../supabase/tests/db.mjs'

const db = await createDb()
createServer(async (req, res) => {
  const send = (code, body) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(body, null, 2)) }
  try {
    if (req.method === 'GET' && req.url === '/leads')
      return send(200, (await db.query('select l.*, t.preferred_date::text, t.preferred_window from leads l left join tours t on t.lead_id = l.id order by l.created_at')).rows)
    if (req.method === 'POST' && req.url === '/rest/v1/rpc/submit_lead') {
      let raw = ''; for await (const c of req) raw += c
      return send(200, (await db.query('select public.submit_lead($1::jsonb) id', [JSON.stringify(JSON.parse(raw).p)])).rows[0].id)
    }
    send(404, { message: 'not found' })
  } catch (e) { send(400, { code: e.code, message: e.message }) }
}).listen(54399, '127.0.0.1', () => console.log('Local database on http://127.0.0.1:54399'))
