// Demo accounts and sample activity. Everything uses @demo.worksmith.test addresses.
//   npm run demo:load    adds it (needs DEMO_MODE=true)
//   npm run demo:clear   removes it again before going live
import { randomBytes } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'
import { connect, loadEnv } from './env.mjs'

const env = loadEnv(), domain = '@demo.worksmith.test', clear = process.argv[2] === 'clear'
if (!clear && env.DEMO_MODE !== 'true') throw new Error('Set DEMO_MODE=true in .env.local first.')
const db = await connect(env)
const auth = createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } }).auth.admin
const q = async (sql, p) => (await db.query(sql, p)).rows

async function removeAll() {
  await db.query('begin')
  await db.query(`delete from public.bookings where customer_email like '%' || $1::text`, [domain])
  await db.query(`delete from public.leads where email like '%' || $1::text`, [domain])
  await db.query('commit')
  for (const { id } of await q(`select id from auth.users where email like '%' || $1::text`, [domain])) {
    const { error } = await auth.deleteUser(id); if (error) throw error
  }
}

try {
  await removeAll()
  if (clear) { console.log('Demo data removed.') } else {
    const logins = [], ids = {}
    for (const [who, role, name] of [['admin', 'admin', 'Demo Admin'], ['reception', 'reception', 'Demo Reception'], ['customer', 'member', 'Asha Rao']]) {
      const email = who + domain, password = 'Ws-' + randomBytes(9).toString('base64url')
      const { data, error } = await auth.createUser({ email, password, email_confirm: true })
      if (error) throw error
      ids[who] = data.user.id
      await q('update public.profiles set role = $1, full_name = $2, phone = $3 where id = $4', [role, name, '+919800000001', ids[who]])
      logins.push(role === 'member' ? `| Customer | /login/ | ${email} | a code shown on screen |` : `| ${name.slice(5)} | /staff/login/ | ${email} | \`${password}\` |`)
    }
    const [loc] = await q('select id, open_days from public.locations order by slug limit 1')
    const india = n => new Date(Date.now() + 5.5 * 36e5 + n * 864e5)
    const open = []; for (let n = 0; open.length < 6; n++) if (loc.open_days.includes(india(n).getUTCDay())) open.push(india(n).toISOString().slice(0, 10))
    const people = ['Ravi Kumar', 'Meera Iyer', 'Farhan Ali', 'Sneha Reddy', 'Arjun Nair', 'Divya Shah', 'Kiran Joshi', 'Nisha Verma']
    const mail = n => n.toLowerCase().replace(' ', '.') + domain
    let skipped = 0
    const book = async (type, day, from, to, qty, name, method, user = null) => {
      try {
        const [b] = await q(`select * from private.make_booking($1, $2, null, $3, $4, $5, null, $6, $7, $8, '+919800000002', null, $9, 'confirmed')`,
          [type, day, from, to, qty, user, name, user ? 'customer' + domain : mail(name), user ? 'online' : 'front_desk'])
        if (method) await q('insert into public.payments (booking_id, method, amount_paise) values ($1, $2, $3)', [b.id, method, b.amount_paise])
        return b.id
      } catch (e) { if (!/in_the_past|not_available/.test(e.message)) throw e; skipped++ } // for example, late in the day
    }
    for (const [i, day] of open.entries()) {
      for (let k = 0; k < 5 - (i % 3); k++) await book('day-passes', day, null, null, 1 + ((i + k) % 3), people[(i * 3 + k) % 8], k === 1 ? null : ['upi', 'cash', 'card'][k % 3])
      await book('meeting-rooms', day, '10:00', '12:00', 1, people[i], 'upi')
      await book('meeting-rooms', day, '14:00', '16:00', 1, people[(i + 4) % 8], 'card')
      if (i % 2) await book('conference-rooms', day, '11:00', '14:00', 1, people[(i + 2) % 8], 'bank_transfer')
    }
    await book('day-passes', open[1], null, null, 1, 'Asha Rao', 'demo', ids.customer)
    const board = await book('board-rooms', open[3], '10:00', '13:00', 1, 'Asha Rao', 'demo', ids.customer)
    if (board) await q(`insert into public.cancellation_requests (booking_id, reason) values ($1, 'Our client moved the meeting to next month.')`, [board])

    const lead = async p => (await q('select public.submit_lead($1::jsonb) id', [JSON.stringify({ phone: '+919800000003', ...p })]))[0].id
    const asha = { name: 'Asha Rao', email: 'customer' + domain }, by = n => ({ name: n, email: mail(n) })
    const l1 = await lead({ kind: 'quote', ...asha, company: 'Rao Design Studio', space_type: 'md-cabins', team_size: 4, start_date: open[5], message: 'We need a private cabin for a team of four.', source_page: '/get-quote/' })
    await q(`insert into public.quotes (lead_id, description, quantity, unit_price_paise, period, gst_percent, valid_until, status) values ($1, 'MD Cabin for 4 people', 1, 3500000, 'month', 18, current_date + 14, 'sent')`, [l1])
    await q(`update public.leads set status = 'quote_sent' where id = $1`, [l1])
    await lead({ kind: 'quote', ...by(people[1]), company: 'Iyer Analytics', space_type: 'dedicated-desks', team_size: 12, message: 'Looking for 12 desks together.', source_page: '/pricing/' })
    const l3 = await lead({ kind: 'quote', ...by(people[2]), space_type: 'virtual-office', team_size: 1, source_page: '/get-quote/' }); await q(`update public.leads set status = 'contacted' where id = $1`, [l3])
    await lead({ kind: 'contact', ...by(people[3]), subject: 'Parking', message: 'Do you have parking for two-wheelers?', source_page: '/contact-us/' })
    await lead({ kind: 'tour', ...by(people[4]), tour_date: open[1], tour_window: 'morning', source_page: '/book-a-tour/' })
    const l6 = await lead({ kind: 'tour', ...asha, tour_date: open[2], tour_window: 'afternoon', source_page: '/book-a-tour/' })
    await q(`update public.tours set status = 'confirmed', scheduled_at = ($2::date + time '13:00') at time zone 'Asia/Kolkata' where lead_id = $1`, [l6, open[2]])
    await q(`update public.leads set status = 'tour_scheduled' where id = $1`, [l6])
    const l7 = await lead({ kind: 'quote', ...by(people[5]), company: 'Shah Exports', space_type: 'dedicated-desks', team_size: 6, source_page: '/get-quote/' }); await q(`update public.leads set status = 'won' where id = $1`, [l7])

    writeFileSync(new URL('../DEMO-LOGINS.local.md', import.meta.url), `# Demo logins\n\nNot saved to Git. Running \`npm run demo:load\` again makes new passwords.\n\n| Role | Page | Email | Password |\n|---|---|---|---|\n${logins.join('\n')}\n`)
    const [n] = await q(`select (select count(*) from public.bookings) bookings, (select count(*) from public.leads) leads`)
    console.log(`Demo data ready: ${n.bookings} bookings, ${n.leads} leads${skipped ? ` (${skipped} skipped because the time has passed)` : ''}. Logins are in DEMO-LOGINS.local.md`)
  }
} finally { await db.end() }
