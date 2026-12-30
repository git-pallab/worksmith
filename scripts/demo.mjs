// Demo accounts and sample activity. Everything uses @demo.worksmith.test addresses.
//   npm run demo:load    adds it (needs DEMO_MODE=true)
//   npm run demo:clear   removes it again before going live
import { randomBytes } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'
import { connect, loadEnv } from './env.mjs'

const env = loadEnv(), domain = '@demo.worksmith.test', clear = process.argv[2] === 'clear'
// An obviously made-up GSTIN, so demo invoices look complete. demo:clear removes it again.
const sampleGstin = '36ABCDE1234F1Z1'
if (!clear && env.DEMO_MODE !== 'true') throw new Error('Set DEMO_MODE=true in .env.local first.')
const db = await connect(env)
const auth = createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } }).auth.admin
const q = async (sql, p) => (await db.query(sql, p)).rows

// Announcements and events have no customer, so the demo ones are known by their ids.
const demoId = n => `00000000-0000-4000-8000-0000000000${n}`, news = [demoId(11), demoId(12)], events = [demoId(21), demoId(22)]

async function removeAll() {
  await db.query('begin')
  await db.query(`create temp table demo_users on commit drop as select id from auth.users where email like '%' || $1::text`, [domain])
  await db.query('delete from public.visitors where host_id in (select id from demo_users) or created_by in (select id from demo_users)')
  await db.query('delete from public.tickets where user_id in (select id from demo_users) or (user_id is null and id in (select ticket_id from public.ticket_messages where author in (select id from demo_users)))')
  await db.query('delete from public.announcements where id = any($1) or created_by in (select id from demo_users)', [news])
  await db.query('delete from public.events where id = any($1) or created_by in (select id from demo_users)', [events])
  await db.query('delete from public.space_blocks where created_by in (select id from demo_users)')
  // Demo invoices, contracts and companies, in the order their links allow. Real ones are never touched.
  await db.query(`create temp table demo_companies on commit drop as select company_id id from public.company_members where is_owner and email like '%' || $1::text`, [domain])
  await db.query(`create temp table demo_invoices on commit drop as select id from public.invoices where buyer_email like '%' || $1::text
    or company_id in (select id from demo_companies) or booking_id in (select id from public.bookings where customer_email like '%' || $1::text)`, [domain])
  await db.query('delete from public.payments where invoice_id in (select id from demo_invoices)')
  await db.query('delete from public.invoices where id in (select id from demo_invoices)')
  // Numbering continues after the last real invoice, or starts again at 1 when there is none.
  await db.query(`update public.invoice_counters c set last = coalesce((select max(split_part(number, '/', 3)::int) from public.invoices i
    where i.location_id = c.location_id and split_part(number, '/', 1) = c.series and split_part(number, '/', 2) = c.fy), 0)`)
  await db.query('delete from public.invoice_counters where last = 0')
  await db.query('update public.locations set gstin = null, legal_name = null where gstin = $1', [sampleGstin])
  await db.query(`delete from public.bookings where customer_email like '%' || $1::text`, [domain])
  await db.query('delete from public.memberships where company_id in (select id from demo_companies)')
  await db.query('delete from public.companies where id in (select id from demo_companies)')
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
    await q(`update public.locations set gstin = $1, legal_name = coalesce(legal_name, 'Worksmith (sample company)') where gstin is null`, [sampleGstin])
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
    const pass = await book('day-passes', open[1], null, null, 1, 'Asha Rao', 'demo', ids.customer)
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

    // Two places out of use, and a customer who would like to come on another day.
    const block = (name, from, to, reason) => q(`insert into public.space_blocks (space_id, during, reason, created_by) select id, tstzrange($2::timestamptz, $3::timestamptz), $4, $5 from public.spaces where name = $1`, [name, from, to, reason, ids.reception])
    await block('Conference Room 2', `${open[1]}T14:00+05:30`, `${open[1]}T16:00+05:30`, 'Repair: projector')
    await block('Desk F 31', `${open[0]}T00:00+05:30`, `${open[5]}T18:00+05:30`, 'Broken chair')
    if (pass) await q(`insert into public.change_requests (booking_id, during, message) select $1, tstzrange(($2::date + open_time) at time zone timezone, ($2::date + close_time) at time zone timezone, '[)'), 'My train arrives a few days later.' from public.locations where id = $3`, [pass, open[4], loc.id])

    // Contracts: one running for the demo customer, one ending soon with an unpaid month, one waiting for acceptance.
    await q(`select set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claims', $2, false)`, [ids.admin, JSON.stringify({ sub: ids.admin, role: 'authenticated' })])
    const space = async (...names) => (await q('select id from public.spaces where name = any($1) and active', [names])).map(r => r.id), ago = n => india(-n).toISOString().slice(0, 10)
    const contract = async (p, sign) => {
      const [{ id }] = await q('select public.create_membership($1::jsonb) id', [JSON.stringify(p)])
      if (sign) {
        await q('select public.accept_contract($1, $2)', [id, sign])
        // Give past months the dates they would have had.
        await q(`update public.invoices set issued_on = period_start, due_on = period_start + 7 where membership_id = $1`, [id])
      }
      return id
    }
    const settle = (id, unpaid) => q(`insert into public.payments (invoice_id, method, amount_paise, created_at) select id, 'bank_transfer', total_paise, issued_on + interval '2 days' from public.invoices
      where membership_id = $1 and kind = 'invoice' and issued_on < current_date - 3 order by period_start offset 0 limit (select greatest(count(*) - $2, 0) from public.invoices where membership_id = $1)`, [id, unpaid])
    const m1 = await contract({ email: asha.email, contact: 'Asha Rao', company: 'Rao Design Studio', address: 'Road No. 2, Banjara Hills, Hyderabad', description: 'Dedicated desks', quantity: 2, price_paise: 799900, start: ago(70), months: 11, room_hours: 8, deposit_paise: 1600000, spaces: await space('Desk D 1', 'Desk D 2') }, 'Asha Rao')
    await settle(m1, 1)
    await q(`insert into public.company_members (email, company_id, name) select $1, company_id, 'Nikhil Rao' from public.memberships where id = $2`, ['nikhil.rao' + domain, m1])
    const m2 = await contract({ email: mail(people[5]), contact: people[5], company: 'Shah Exports', address: 'Madhapur, Hyderabad', description: 'MD Cabin for 4 people', quantity: 1, price_paise: 3500000, start: ago(160), months: 6, room_hours: 10, deposit_paise: 7000000, spaces: await space('MD Cabin 1') }, people[5])
    await settle(m2, 1)
    await contract({ email: mail(people[1]), contact: people[1], company: 'Iyer Analytics', description: 'Dedicated desks for 12 people', quantity: 12, price_paise: 749900, start: open[5], months: 11, room_hours: 12, spaces: await space(...Array.from({ length: 12 }, (_, i) => `Desk D ${i + 11}`)) })

    // Front desk and community.
    const act = who => q(`select set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claims', $2, false)`, [ids[who], JSON.stringify({ sub: ids[who], role: 'authenticated' })])
    const today = india(0).toISOString().slice(0, 10)
    await act('customer')
    await q(`select public.invite_visitor('Priya Menon', '+919800000004', $1, '11:30', 'Design review')`, [today])
    await q(`select public.invite_visitor('Rohit Desai', null, $1, '15:00', 'Interview')`, [today])
    await q(`select public.invite_visitor('Anita George', '+919800000005', $1, null, 'Client meeting')`, [open.find(d => d > today)])
    const ticket = async (...p) => (await q('select public.open_ticket($1, $2, $3) id', p))[0].id
    await ticket('internet', 'Wi-Fi is slow near the windows', 'Video calls keep dropping at desks D 1 and D 2 since yesterday afternoon.')
    const t2 = await ticket('access', 'Extra key for our lockers', 'Could we get a second key for the lockers next to our desks?')
    await act('reception')
    await q('select public.reply_ticket($1, $2, true)', [t2, 'Spare keys are in the office drawer.'])
    await q('select public.reply_ticket($1, $2)', [t2, 'Of course. A second key is waiting for you at reception.'])
    const [walkIn] = await q(`select public.log_visitor('Suresh Babu', '+919800000006', 'Shah Exports', 'Delivery') id`)
    await q('select public.visitor_arrived(id) from public.visitors where host_id = $1 and name = $2 and expected_on = $3', [ids.customer, 'Priya Menon', today])
    await q('select public.visitor_left($1)', [walkIn.id])
    await q('select public.member_check_in(company_id, $2) from public.memberships where id = $1', [m1, 'nikhil.rao' + domain])
    await ticket('equipment', 'Projector lamp in Conference Room 1', 'The picture is dim. The supplier has been called.')
    await q(`insert into public.announcements (id, title, body, audience, show_from, show_until, created_by) values
      ($1, 'New coffee machine on the 9th floor', 'The coffee bar has a new machine, with oat milk on request. Tell us what you think!', 'everyone', $3, null, $5),
      ($2, 'Fire drill next week', 'We will run a short fire drill. Please leave by the stairs when you hear the alarm; it takes about 15 minutes.', 'members', $3, $4, $5)`, [...news, today, india(10).toISOString().slice(0, 10), ids.reception])
    const at = (n, t) => `${india(n).toISOString().slice(0, 10)}T${t}:00+05:30`
    await q(`insert into public.events (id, title, description, place, starts_at, ends_at, seats, audience, created_by) values
      ($1, 'Founders’ breakfast', 'Meet the other teams over breakfast. Come as you are; food is on us.', 'Coffee Bar', $3, $4, 20, 'everyone', $7),
      ($2, 'Pool tournament', 'Teams of two. Prizes for the first three teams.', 'Recreational Area', $5, $6, 16, 'members', $7)`, [...events, at(6, '09:00'), at(6, '10:30'), at(12, '17:00'), at(12, '19:00'), ids.reception])
    await act('customer')
    await q('select public.join_event($1, 2)', [events[0]])

    // Number the demo invoices by date, as they would have been. Skipped as soon as a real invoice exists.
    const [{ real }] = await q(`select count(*)::int real from public.invoices where buyer_email is null or buyer_email not like '%' || $1::text`, [domain])
    if (!real) {
      await q(`update public.invoices set number = left(id::text, 16)`)
      await q(`update public.invoices i set number = x.series || x.n from (select id, (select c.series || '/' || c.fy || '/' from public.invoice_counters c where (c.series like '%C') = (kind = 'credit_note') order by c.fy desc limit 1) series,
        lpad(row_number() over (partition by kind order by issued_on, created_at, period_start)::text, 5, '0') n from public.invoices) x where x.id = i.id`)
    }

    writeFileSync(new URL('../DEMO-LOGINS.local.md', import.meta.url), `# Demo logins\n\nNot saved to Git. Running \`npm run demo:load\` again makes new passwords.\n\n| Role | Page | Email | Password |\n|---|---|---|---|\n${logins.join('\n')}\n`)
    const [n] = await q(`select (select count(*) from public.bookings) bookings, (select count(*) from public.leads) leads, (select count(*) from public.memberships) memberships, (select count(*) from public.invoices) invoices`)
    console.log(`Demo data ready: ${n.bookings} bookings, ${n.leads} leads, ${n.memberships} memberships, ${n.invoices} invoices${skipped ? ` (${skipped} skipped because the time has passed)` : ''}. Logins are in DEMO-LOGINS.local.md`)
  }
} finally { await db.end() }
