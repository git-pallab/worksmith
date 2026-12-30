import assert from 'node:assert/strict'
import { createDb } from './db.mjs'

const db = await createDb()
const ids = {}
for (const [who, role] of [['admin', 'admin'], ['desk', 'reception'], ['asha', 'member'], ['ravi', 'member'], ['tara', 'member']]) {
  ids[who] = crypto.randomUUID()
  await db.query('insert into auth.users values ($1, $2)', [ids[who], who + '@test.in'])
  await db.query('update public.profiles set role = $1, full_name = $3 where id = $2', [role, ids[who], who])
}
const as = (who, sql, params = []) => db.transaction(async tx => {
  await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [ids[who] ?? ''])
  await tx.exec(`set local role ${who === 'anon' || who === 'service_role' ? who : 'authenticated'}`)
  return (await tx.query(sql, params)).rows
})
const rpc = async (who, fn, args = {}) => {
  const k = Object.keys(args), r = await as(who, `select * from public.${fn}(${k.map((n, i) => `${n} => $${i + 1}`).join(', ')})`, Object.values(args))
  return r[0] && fn in r[0] ? r[0][fn] : r
}
const all = async (sql, p) => (await db.query(sql, p)).rows
const one = async (sql, p) => (await all(sql, p))[0]
const today = (await one('select private.today()::text d')).d
const plus = n => { const d = new Date(today); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }
// Asha owns a company with a running membership and Tara is on her team. Ravi has neither.
const membership = await rpc('admin', 'create_membership', { p: { email: 'asha@test.in', contact: 'Asha', company: 'Rao Studio', description: 'Desks', quantity: 1, price_paise: 100000, start: today, months: 2 } })
await rpc('admin', 'accept_contract', { p_membership: membership, p_name: 'Asha' })
const { c: company } = await one('select company_id c from memberships where id=$1', [membership])
await rpc('asha', 'add_team_member', { p_company: company, p_email: 'tara@test.in', p_name: 'Tara' })
const invite = (who, day, name = 'Guest') => rpc(who, 'invite_visitor', { p_name: name, p_phone: null, p_day: day })
const event = async (o = {}) => (await as('desk', `insert into events (title, description, place, starts_at, ends_at, seats, audience) values ('Meetup', 'x', 'Lounge', now() + interval '2 days', now() + interval '2 days 2 hours', $1, $2) returning id`, [o.seats ?? null, o.audience ?? 'everyone']))[0].id

const tests = {
  async 'pass: staff see the person and membership; customers cannot look anyone up'() {
    const p = await rpc('desk', 'pass_details', { p_user: ids.tara }); assert.equal(p.company, 'Rao Studio'); assert.equal(p.member, true); assert.equal(p.checked_in_at, null)
    const r = await rpc('desk', 'pass_details', { p_user: ids.ravi }); assert.equal(r.member, false); assert.equal(r.company, null)
    for (const w of ['asha', 'ravi']) await assert.rejects(rpc(w, 'pass_details', { p_user: ids.tara }), /not_allowed/)
    await assert.rejects(rpc('desk', 'pass_details', { p_user: ids.admin }), /not_found/); await assert.rejects(rpc('anon', 'pass_details', { p_user: ids.tara }), /permission denied/)
  },
  async 'member check-in: once a day, members only, staff only'() {
    const go = (w, e) => rpc(w, 'member_check_in', { p_company: company, p_email: e })
    await go('desk', 'tara@test.in'); await go('desk', 'tara@test.in'); assert.equal((await all('select 1 from check_ins')).length, 1)
    assert.ok((await rpc('desk', 'pass_details', { p_user: ids.tara })).checked_in_at)
    await assert.rejects(go('desk', 'ravi@test.in'), /not_a_member/); await assert.rejects(go('tara', 'tara@test.in'), /not_allowed/)
    assert.equal((await as('tara', 'select * from check_ins')).length, 1, 'own check-in'); assert.equal((await as('asha', 'select * from check_ins')).length, 0, 'nobody else’s')
  },
  async 'visitors: members invite on membership days, others only for a booked day'() {
    await invite('tara', plus(3)); await assert.rejects(invite('tara', plus(80)), /no_visit_reason/); await assert.rejects(invite('ravi', plus(3)), /no_visit_reason/)
    await assert.rejects(invite('tara', plus(-1)), /date_invalid/); await assert.rejects(invite('tara', plus(100)), /visit_too_far/); await assert.rejects(invite('anon', today), /permission denied/)
    let d = 7; while (new Date(plus(d)).getUTCDay() !== 2) d++
    await rpc('ravi', 'hold_booking', { p_space_type: 'day-passes', p_start: plus(d), p_name: 'Ravi', p_phone: '1' }); await assert.rejects(invite('ravi', plus(d)), /no_visit_reason/, 'an unpaid hold is not enough')
    await db.query(`update bookings set status='confirmed', hold_expires_at=null where user_id=$1`, [ids.ravi]); await invite('ravi', plus(d))
    assert.equal((await one('select host_name h from visitors where host_id=$1', [ids.tara])).h, 'tara, Rao Studio')
  },
  async 'visitors: arrival only on the day, then leaving, each once; hosts see only their own'() {
    const v = await invite('asha', today), later = await invite('asha', plus(2))
    await assert.rejects(rpc('asha', 'visitor_arrived', { p_visitor: v }), /not_allowed/); await assert.rejects(rpc('desk', 'visitor_arrived', { p_visitor: later }), /cannot_change_visit/)
    await assert.rejects(rpc('desk', 'visitor_left', { p_visitor: v }), /cannot_change_visit/)
    await rpc('desk', 'visitor_arrived', { p_visitor: v }); await assert.rejects(rpc('desk', 'visitor_arrived', { p_visitor: v }), /cannot_change_visit/)
    assert.equal((await rpc('desk', 'desk_summary')).visitors_inside, 1); await assert.rejects(rpc('asha', 'cancel_visitor', { p_visitor: v }), /cannot_change_visit/)
    await rpc('desk', 'visitor_left', { p_visitor: v }); assert.equal((await rpc('desk', 'desk_summary')).visitors_inside, 0)
    await assert.rejects(rpc('tara', 'cancel_visitor', { p_visitor: later }), /cannot_change_visit/); await rpc('asha', 'cancel_visitor', { p_visitor: later })
    assert.ok((await as('asha', 'select * from visitors')).every(x => x.host_id === ids.asha)); assert.ok((await as('desk', 'select * from visitors')).length >= 4)
  },
  async 'visitors: walk-ins by staff only; a day has a limit for each host'() {
    await rpc('desk', 'log_visitor', { p_name: 'Courier', p_phone: null, p_host: 'Reception' }); await assert.rejects(rpc('asha', 'log_visitor', { p_name: 'x', p_phone: null, p_host: 'x' }), /not_allowed/)
    for (let i = 0; i < 20; i++) await invite('asha', plus(5)); await assert.rejects(invite('asha', plus(5)), /too_many_visitors/)
  },
  async 'tickets: replies move the status; staff notes stay hidden from the customer'() {
    const t = await rpc('asha', 'open_ticket', { p_category: 'internet', p_subject: 'Slow', p_body: 'Wi-Fi is slow' }), st = async () => (await one('select status s from tickets where id=$1', [t])).s
    assert.equal((await rpc('desk', 'desk_summary')).open_tickets, 1)
    await rpc('desk', 'reply_ticket', { p_ticket: t, p_body: 'Router is old', p_internal: true }); assert.equal(await st(), 'open')
    await rpc('desk', 'reply_ticket', { p_ticket: t, p_body: 'Please restart' }); assert.equal(await st(), 'answered')
    const seen = await as('asha', 'select * from ticket_messages'); assert.equal(seen.length, 2); assert.ok(!seen.some(m => m.internal)); assert.equal((await as('desk', 'select * from ticket_messages')).length, 3)
    await rpc('asha', 'close_ticket', { p_ticket: t }); assert.equal(await st(), 'resolved'); await rpc('asha', 'reply_ticket', { p_ticket: t, p_body: 'Again', p_internal: true }); assert.equal(await st(), 'open')
    assert.equal((await one('select internal i from ticket_messages order by id desc limit 1')).i, false)
    for (const [f, a] of [['reply_ticket', { p_ticket: t, p_body: 'x' }], ['close_ticket', { p_ticket: t }]]) await assert.rejects(rpc('ravi', f, a), /not_found/)
    assert.equal((await as('ravi', 'select * from tickets')).length, 0); assert.equal((await as('ravi', 'select * from ticket_messages')).length, 0)
    await assert.rejects(rpc('asha', 'update_ticket', { p_ticket: t, p_status: 'resolved' }), /not_allowed/)
    await assert.rejects(rpc('desk', 'update_ticket', { p_ticket: t, p_status: 'open', p_assigned: ids.asha }), /not_staff/); await rpc('desk', 'update_ticket', { p_ticket: t, p_status: 'resolved', p_assigned: ids.admin })
  },
  async 'tickets: staff can raise their own, which no customer sees; customers have a limit'() {
    const t = await rpc('desk', 'open_ticket', { p_category: 'equipment', p_subject: 'AC', p_body: 'Broken' }); await rpc('admin', 'reply_ticket', { p_ticket: t, p_body: 'Called' })
    assert.equal((await one('select status s from tickets where id=$1', [t])).s, 'open'); for (const w of ['asha', 'ravi', 'tara']) assert.equal((await as(w, 'select * from tickets where id=$1', [t])).length, 0)
    await assert.rejects(rpc('ravi', 'reply_ticket', { p_ticket: t, p_body: 'x' }), /not_found/)
    for (let i = 0; i < 10; i++) await rpc('ravi', 'open_ticket', { p_category: 'other', p_subject: 'x', p_body: 'x' }); await assert.rejects(rpc('ravi', 'open_ticket', { p_category: 'other', p_subject: 'x', p_body: 'x' }), /too_many_tickets/)
  },
  async 'announcements: right people, right days, written by staff only'() {
    const add = (w, t, a, f, u) => as(w, 'insert into announcements (title, body, audience, show_from, show_until) values ($1, $1, $2, $3, $4)', [t, a, f, u])
    await add('desk', 'all', 'everyone', today, null); await add('desk', 'team', 'members', today, today); await add('admin', 'later', 'everyone', plus(1), null); await add('admin', 'old', 'everyone', plus(-5), plus(-1))
    const see = async w => (await as(w, 'select title from announcements order by title')).map(r => r.title).join()
    assert.equal(await see('ravi'), 'all'); assert.equal(await see('tara'), 'all,team'); assert.equal(await see('desk'), 'all,later,old,team')
    await assert.rejects(add('asha', 'x', 'everyone', today, null), /row-level security/); await assert.rejects(as('anon', 'select * from announcements'), /permission denied/)
    await as('asha', `update announcements set title='hacked'`); await as('asha', 'delete from announcements'); assert.equal(await see('desk'), 'all,later,old,team')
  },
  async 'events: seats never overbooked, changes replace, members-only respected'() {
    const e = await event({ seats: 3 }), join = (w, n, x = e) => rpc(w, 'join_event', { p_event: x, p_seats: n })
    await join('asha', 2); await assert.rejects(join('ravi', 2), /event_full/); await join('ravi', 1); await assert.rejects(join('asha', 3), /event_full/); await join('asha', 1); await join('tara', 1); await assert.rejects(join('tara', 6), /seats_invalid/)
    const [mine] = (await rpc('asha', 'coming_events')).filter(x => x.id === e); assert.equal(mine.taken, 3); assert.equal(mine.mine, 1)
    await assert.rejects(as('desk', 'update events set seats=2 where id=$1', [e]), /seats_taken/); await rpc('tara', 'leave_event', { p_event: e }); await as('desk', 'update events set seats=2 where id=$1', [e])
    const m = await event({ audience: 'members' }); await assert.rejects(join('ravi', 1, m), /members_only/); assert.ok(!(await rpc('ravi', 'coming_events')).some(x => x.id === m)); await join('tara', 1, m)
    assert.equal((await as('ravi', 'select * from event_guests')).length, 1); assert.equal((await as('ravi', 'select * from events')).length, 0)
    await assert.rejects(rpc('asha', 'event_guest_list', { p_event: e }), /not_allowed/); assert.equal((await rpc('desk', 'event_guest_list', { p_event: e })).length, 2)
  },
  async 'events: a cancelled one takes no more guests and stays visible to those who joined'() {
    const e = await event(); await rpc('asha', 'join_event', { p_event: e, p_seats: 1 }); await as('desk', 'update events set cancelled_at=now() where id=$1', [e])
    await assert.rejects(rpc('ravi', 'join_event', { p_event: e, p_seats: 1 }), /event_closed/)
    assert.equal((await rpc('asha', 'coming_events')).find(x => x.id === e).cancelled, true); assert.ok(!(await rpc('ravi', 'coming_events')).some(x => x.id === e))
    await db.query(`update events set cancelled_at=null, starts_at=now() - interval '1 hour' where id=$1`, [e]); await assert.rejects(rpc('ravi', 'join_event', { p_event: e, p_seats: 1 }), /event_closed/)
    await assert.rejects(as('asha', `insert into events (title, description, place, starts_at, ends_at) values ('x','x','x',now(),now()+interval '1 hour')`), /row-level security/)
  },
  async 'nobody can write these tables directly; visitors to the site see nothing'() {
    for (const w of ['asha', 'desk', 'admin']) for (const q of [`update visitors set name='x'`, 'delete from visitors', `update tickets set status='resolved'`, 'delete from ticket_messages', 'delete from event_guests', 'delete from check_ins', 'delete from events']) await assert.rejects(as(w, q), /permission denied/, q)
    for (const t of ['visitors', 'tickets', 'ticket_messages', 'events', 'event_guests', 'check_ins']) await assert.rejects(as('anon', 'select * from ' + t), /permission denied/)
    await assert.rejects(rpc('anon', 'coming_events'), /permission denied/); await assert.rejects(rpc('asha', 'desk_summary'), /not_allowed/)
  },
}
let failed = 0
for (const [name, fn] of Object.entries(tests)) {
  try { await fn(); console.log('ok   ' + name) } catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + e.message.split('\n').slice(0, 6).join('\n     ') + '\n     ' + e.stack.split('\n').find(l => /community\.mjs/.test(l))?.trim()) }
}
console.log(`${Object.keys(tests).length - failed} passed, ${failed} failed`)
process.exit(failed ? 1 : 0)
