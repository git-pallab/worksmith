// Changing bookings, change requests, spaces out of use, no-shows and reports.
import assert from 'node:assert/strict'
import { createDb } from './db.mjs'

const db = await createDb()
const ids = {}
for (const [who, role] of [['admin', 'admin'], ['desk', 'reception'], ['asha', 'member'], ['ravi', 'member']]) {
  ids[who] = crypto.randomUUID()
  await db.query('insert into auth.users values ($1, $2)', [ids[who], who + '@test.in'])
  await db.query('update public.profiles set role = $1 where id = $2', [role, ids[who]])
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
const plus = (n, from = today) => { const d = new Date(from); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }
const tuesday = (() => { let d = plus(7); while (new Date(d).getUTCDay() !== 2) d = plus(1, d); return d })()
const day = n => plus(n, tuesday)
const at = (d, h) => `${d}T${String(h).padStart(2, '0')}:00:00+05:30`
const walkIn = (d, from, to, method = 'upi', type = 'meeting-rooms', more = {}) => rpc('desk', 'staff_book', { p_space_type: type, p_start: d, p_from: from, p_to: to, p_name: 'Walk In', p_method: method, ...more })
const pass = (d, method = 'upi', more = {}) => rpc('desk', 'staff_book', { p_space_type: 'day-passes', p_start: d, p_name: 'Pass', p_method: method, ...more })
const change = (id, d, from, to, more = {}) => rpc('desk', 'change_booking', { p_booking: id, p_start: d, p_from: from, p_to: to, ...more })
const booking = id => one(`select b.*, lower(during) a, upper(during) z, private.net_paid(b.id) paid, (select string_agg(s.name, ', ' order by length(s.name), s.name) from booking_items i join spaces s on s.id = i.space_id where i.booking_id = b.id and i.active) places from bookings b where id = $1`, [id])
const invoices = id => all('select * from invoice_list where booking_id = $1 order by number', [id])
const space = async name => (await one('select id from spaces where name = $1', [name])).id
const own = async (who, a) => { const id = await rpc(who, 'hold_booking', { p_name: who, p_phone: '+919876543210', ...a }); const { amount_paise } = await booking(id); await rpc('service_role', 'confirm_payment', { p_booking: id, p_method: 'demo', p_reference: 'r-' + id, p_amount_paise: amount_paise }); return id }
/** Makes a booking happen around now, whatever the time is while the tests run. */
const shift = async (id, from, to) => { await db.query(`update bookings set during = tstzrange(now() + $2::interval, now() + $3::interval) where id = $1`, [id, from, to]); await db.query(`update booking_items i set during = b.during from bookings b where b.id = i.booking_id and b.id = $1`, [id]) }

const tests = {
  async 'same length and rate: the price and the invoice stay, the old time is free again'() {
    const id = await walkIn(day(0), '10:00', '12:00')
    await db.query(`update space_types set price_paise = 90000 where slug = 'meeting-rooms'`)
    const r = await change(id, day(1), '14:00', '16:00')
    await db.query(`update space_types set price_paise = 60000 where slug = 'meeting-rooms'`)
    assert.equal(r.new_price, 120000); const b = await booking(id)
    assert.equal(b.amount_paise, 120000); assert.equal(+b.a, +new Date(at(day(1), 14))); assert.equal(b.places, 'Meeting Room 1')
    assert.equal((await invoices(id)).length, 1)
    assert.equal((await rpc('anon', 'day_slots', { p_space_type: 'meeting-rooms', p_day: day(0) }))[0].taken.length, 0)
  },
  async 'a check saves nothing'() {
    const id = await walkIn(day(0), '10:00', '11:00'), before = await booking(id)
    const r = await change(id, day(0), '10:00', '13:00', { p_check: true })
    assert.deepEqual([r.old_price, r.new_price, r.paid, r.places], [60000, 180000, 60000, 'Meeting Room 1'])
    assert.deepEqual(await booking(id), before); assert.equal((await all('select 1 from booking_events where booking_id=$1', [id])).length, 0)
    await rpc('desk', 'staff_cancel', { p_booking: id, p_reason: 'x' })
  },
  async 'a longer paid booking: the difference is due, and paying it replaces the invoice'() {
    const id = await walkIn(day(2), '10:00', '11:00')
    await change(id, day(2), '10:00', '12:00')
    let b = await booking(id); assert.equal(b.amount_paise - b.paid, 60000); assert.equal((await invoices(id)).length, 1)
    await rpc('desk', 'record_payment', { p_booking: id, p_method: 'cash' })
    await assert.rejects(rpc('desk', 'record_payment', { p_booking: id, p_method: 'cash' }), /already_paid/)
    const list = await invoices(id), old = list.find(i => i.state === 'replaced'), now = list.find(i => i.state === 'paid'), note = list.find(i => i.kind === 'credit_note')
    assert.equal(list.length, 3); assert.equal(old.balance_paise, 0); assert.equal(note.total_paise, 60000); assert.equal(note.credits_id, old.id)
    assert.equal(now.total_paise, 120000); assert.equal(now.paid_paise, 120000); assert.match(now.lines[0].description, /10:00 am to 12:00 pm/); assert.equal(now.reason, 'Replaces ' + old.number)
  },
  async 'a shorter paid booking is refunded with a credit note, and can grow again'() {
    const id = await walkIn(day(3), '10:00', '13:00', 'card')
    await change(id, day(3), '10:00', '11:00')
    let b = await booking(id); assert.equal(b.amount_paise, 60000); assert.equal(b.paid, 60000)
    let list = await invoices(id); assert.equal(list.length, 2); assert.equal(list.find(i => i.kind === 'invoice').balance_paise, 0)
    assert.equal((await one(`select method from payments where booking_id=$1 and kind='refund'`, [id])).method, 'card')
    await change(id, day(3), '10:00', '12:00'); await rpc('desk', 'record_payment', { p_booking: id, p_method: 'upi' })
    b = await booking(id); assert.equal(b.paid, 120000)
    list = await invoices(id); const live = list.filter(i => i.kind === 'invoice' && !i.replaced_by)
    assert.equal(live.length, 1); assert.equal(live[0].total_paise, 120000); assert.equal(live[0].balance_paise, 0); assert.ok(list.every(i => i.balance_paise === 0))
    const net = list.reduce((n, i) => n + (i.kind === 'invoice' ? i.total_paise : -i.total_paise), 0); assert.equal(net, 120000)
    await rpc('desk', 'staff_cancel', { p_booking: id, p_reason: 'x', p_refund_paise: 120000 })
    assert.equal((await invoices(id)).reduce((n, i) => n + (i.kind === 'invoice' ? i.total_paise : -i.total_paise), 0), 0)
  },
  async 'keeping the price: nothing to pay or refund in either direction'() {
    const id = await walkIn(day(4), '10:00', '11:00')
    await change(id, day(4), '10:00', '13:00', { p_keep_price: true }); let b = await booking(id)
    assert.equal(b.amount_paise, 60000); assert.equal(b.paid, 60000)
    await change(id, day(4), '10:00', '12:00', { p_keep_price: true }); b = await booking(id)
    assert.equal(b.paid, 60000); assert.equal((await invoices(id)).length, 1)
  },
  async 'an unpaid booking simply gets the new price'() {
    const id = await walkIn(day(4), '14:00', '15:00', 'unpaid')
    await change(id, day(4), '14:00', '17:00'); const b = await booking(id)
    assert.equal(b.amount_paise, 180000); assert.equal(b.gst_paise, 2 * Math.round(180000 * 9 / 118)); assert.equal((await invoices(id)).length, 0)
  },
  async 'another kind of room: its own price and minimum apply'() {
    const id = await walkIn(day(0), '15:00', '16:00', 'unpaid'), board = await space('Board Room')
    await assert.rejects(change(id, day(0), '15:00', '16:00', { p_space: board }), /too_short/)
    await change(id, day(0), '15:00', '17:00', { p_space: board }); const b = await booking(id)
    assert.equal(b.space_type, 'board-rooms'); assert.equal(b.amount_paise, 360000); assert.equal(b.places, 'Board Room')
    for (const n of ['Desk F 1', 'MD Cabin 1']) await assert.rejects(change(id, day(0), '15:00', '17:00', { p_space: await space(n) }), /cannot_move/)
  },
  async 'a taken room, closed days, the past and unchanged times are refused; nothing is lost'() {
    const d = day(8), room = await space('Meeting Room 1'), a = await walkIn(d, '10:00', '12:00', 'upi', 'meeting-rooms', { p_space: room }), b = await walkIn(d, '12:00', '13:00', 'upi', 'meeting-rooms', { p_space: room })
    await assert.rejects(change(a, d, '10:00', '13:00', { p_space: room }), /not_available/)
    await assert.rejects(change(b, day(5), '12:00', '13:00'), /closed_that_day/)
    await assert.rejects(change(b, plus(-7), '12:00', '13:00'), /in_the_past/)
    await assert.rejects(change(b, d, '12:00', '13:00'), /nothing_changed/)
    assert.equal((await booking(a)).places, 'Meeting Room 1'); assert.equal((await booking(b)).places, 'Meeting Room 1')
    // Without a chosen room, the booking may move to another one of the same kind.
    await change(a, d, '10:00', '13:00'); assert.equal((await booking(a)).places, 'Meeting Room 2')
  },
  async 'desks: the same seats are kept when free, and days are charged'() {
    const id = await pass(day(10), 'upi', { p_quantity: 2 }), before = (await booking(id)).places
    const other = await pass(day(13), 'upi', { p_space: await space('Desk F 1') })
    await change(id, day(13), null, null); const b = await booking(id)
    assert.equal(before, 'Desk F 1, Desk F 2'); assert.equal(b.places, 'Desk F 2, Desk F 3'); assert.equal(b.amount_paise, 100000)
    await change(id, day(13), null, null, { p_end: day(14) }); assert.equal((await booking(id)).amount_paise, 200000)
    await assert.rejects(change(id, day(14), null, null, { p_space: await space('Desk F 9') }), /cannot_move/)
    await change(other, day(13), null, null, { p_space: await space('Desk F 25') }); assert.equal((await booking(other)).places, 'Desk F 25')
  },
  async 'somebody who is already here can stay longer, but not move to another start'() {
    const id = await pass(today === day(0) ? today : day(15)); await shift(id, '-1 hour', '1 hour'); await db.query('update bookings set checked_in_at = now() where id=$1', [id])
    await assert.rejects(change(id, day(15), null, null), /already_here/)
  },
  async 'included hours follow the booking, within the month and the limit'() {
    const m = await rpc('admin', 'create_membership', { p: { email: 'asha@test.in', contact: 'Asha', company: 'Rao', description: 'Desk', quantity: 1, price_paise: 100000, start: today, months: 6, room_hours: 3 } })
    await rpc('asha', 'accept_contract', { p_membership: m, p_name: 'Asha' })
    const id = await walkIn(day(1), '09:00', '11:00', 'membership', 'meeting-rooms', { p_email: 'asha@test.in' })
    await change(id, day(1), '09:00', '12:00'); let b = await booking(id); assert.equal(b.covered_hours, 3); assert.equal(b.amount_paise, 0)
    await assert.rejects(change(id, day(1), '09:00', '13:00'), /not_enough_hours/)
    await assert.rejects(change(id, day(1), '09:00', '11:00', { p_space: await space('Board Room') }), /hours_not_allowed/)
    await change(id, day(1), '09:00', '10:00'); b = await booking(id); assert.equal(b.covered_hours, 1); assert.equal((await invoices(id)).length, 0)
  },
  async 'out of use: hidden from the website, not bookable, reported when it clashes, and back in use'() {
    const d = day(9), room = await space('Podcast Studio'), slots = async () => (await rpc('anon', 'day_slots', { p_space_type: 'podcast-studio', p_day: d }))[0].taken
    const id = await walkIn(d, '10:00', '11:00', 'upi', 'podcast-studio')
    assert.equal(await rpc('desk', 'block_space', { p_space: room, p_from: at(d, 10), p_to: at(d, 13), p_reason: 'Repair' }), 1)
    assert.deepEqual(await slots(), [10, 11, 12])
    await assert.rejects(walkIn(d, '12:00', '13:00', 'upi', 'podcast-studio'), /not_available/)
    await assert.rejects(change(id, d, '11:00', '12:00'), /not_available/)
    await change(id, d, '14:00', '15:00')
    const [k] = await as('desk', 'select id from space_blocks'); await rpc('desk', 'unblock_space', { p_block: k.id }); assert.deepEqual(await slots(), [14])
    const desk = await space('Desk F 1'); await rpc('desk', 'block_space', { p_space: desk, p_from: at(d, 0), p_to: at(d, 23), p_reason: 'Chair' })
    assert.equal((await rpc('anon', 'check_availability', { p_space_type: 'day-passes', p_start: d })).filter(s => s.available).length, 39)
    assert.equal((await booking(await pass(d))).places, 'Desk F 2')
    const item = await one(`select i.id from booking_items i join bookings b on b.id=i.booking_id where lower(b.during)::date = $1::date and b.space_type='day-passes'`, [d])
    await assert.rejects(rpc('desk', 'move_booking', { p_item: item.id, p_space: desk }), /not_available/)
    for (const [a, z] of [[at(d, 12), at(d, 11)], [at(plus(-3), 9), at(plus(-2), 9)], [at(d, 9), at(plus(400, d), 9)]]) await assert.rejects(rpc('desk', 'block_space', { p_space: desk, p_from: a, p_to: z, p_reason: 'x' }), /block_invalid/)
  },
  async 'lifting a running block keeps its past on record'() {
    const desk = await space('Desk F 40'); await rpc('desk', 'block_space', { p_space: desk, p_from: at(plus(-2), 9), p_to: at(plus(5), 9), p_reason: 'Lamp' })
    const k = await one('select id from space_blocks where space_id=$1', [desk]); await rpc('desk', 'unblock_space', { p_block: k.id })
    assert.equal((await one('select upper(during) <= now() past from space_blocks where id=$1', [k.id])).past, true)
    await assert.rejects(rpc('desk', 'unblock_space', { p_block: k.id }), /not_found/)
  },
  async 'no-show: only after 30 minutes, frees the room, and can be undone or checked in after all'() {
    const id = await walkIn(day(16), '10:00', '12:00'); await assert.rejects(rpc('desk', 'set_no_show', { p_booking: id, p_on: true }), /too_early_no_show/)
    await shift(id, '-20 minutes', '2 hours'); await assert.rejects(rpc('desk', 'set_no_show', { p_booking: id, p_on: true }), /too_early_no_show/)
    await shift(id, '-40 minutes', '1 hour'); await rpc('desk', 'set_no_show', { p_booking: id, p_on: true })
    assert.equal((await booking(id)).places, null); await assert.rejects(rpc('desk', 'set_no_show', { p_booking: id, p_on: true }), /cannot_no_show/)
    await assert.rejects(change(id, day(16), '10:00', '12:00'), /change_closed/)
    await rpc('desk', 'set_no_show', { p_booking: id, p_on: false }); assert.equal((await booking(id)).places, 'Meeting Room 1')
    await rpc('desk', 'set_no_show', { p_booking: id, p_on: true })
    await db.query(`update bookings set during = tstzrange(greatest(lower(during), date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata'), upper(during)) where id=$1`, [id])
    await rpc('desk', 'check_in', { p_booking: id }); const b = await booking(id); assert.equal(b.places, 'Meeting Room 1'); assert.equal(b.no_show_at, null); assert.ok(b.checked_in_at)
  },
  async 'change requests: one at a time, staff approve or decline, the booking follows'() {
    const id = await own('asha', { p_space_type: 'conference-rooms', p_start: day(2), p_from: '10:00', p_to: '11:00' })
    const ask = (who, a) => rpc(who, 'request_change', { p_booking: id, ...a }), wish = { p_start: day(3), p_from: '15:00', p_to: '17:00', p_message: ' Train ' }
    await assert.rejects(ask('ravi', wish), /not_found/); await assert.rejects(ask('asha', { p_start: day(2), p_from: '10:00', p_to: '11:00' }), /nothing_changed/)
    await assert.rejects(ask('asha', { ...wish, p_start: day(5) }), /closed_that_day/)
    await ask('asha', wish); await assert.rejects(ask('asha', wish), /change_waiting/)
    assert.equal((await as('ravi', 'select * from change_requests')).length, 0); let [q] = await as('asha', 'select * from change_requests'); assert.equal(q.message, 'Train')
    assert.equal((await rpc('desk', 'desk_summary')).pending_changes, 1)
    await rpc('asha', 'withdraw_change', { p_request: q.id }); await ask('asha', wish); [q] = await as('desk', 'select * from change_requests')
    await rpc('desk', 'decide_change', { p_request: q.id, p_approve: true, p_keep_price: true, p_note: 'See you then' })
    let b = await booking(id); assert.equal(+b.a, +new Date(at(day(3), 15))); assert.equal(+b.z, +new Date(at(day(3), 17))); assert.equal(b.amount_paise, 100000)
    await assert.rejects(rpc('desk', 'decide_change', { p_request: q.id, p_approve: true }), /not_found/)
    await ask('asha', { ...wish, p_start: day(4) }); await rpc('desk', 'staff_cancel', { p_booking: id, p_reason: 'x' })
    assert.equal((await one(`select count(*)::int n from change_requests where status='pending'`)).n, 0)
  },
  async 'a desk booking can be asked for on another day'() {
    const id = await own('ravi', { p_space_type: 'day-passes', p_start: day(17) }); await rpc('ravi', 'request_change', { p_booking: id, p_start: day(20) })
    const [q] = await as('desk', `select id from change_requests where booking_id=$1`, [id]); await rpc('desk', 'decide_change', { p_request: q.id, p_approve: true })
    assert.equal(+(await booking(id)).a, +new Date(at(day(20), 9)))
  },
  async 'the front desk can book the hour that is running, the website cannot'() {
    const { h } = await one(`select extract(hour from now() at time zone 'Asia/Kolkata')::int h`), t = n => `${String(n).padStart(2, '0')}:00`
    if (h > 22) return
    const [old] = await all('select open_time, close_time, open_days from locations'); await db.query(`update locations set open_time='00:00', close_time='23:59:59', open_days='{0,1,2,3,4,5,6}'`)
    const a = { p_space_type: 'podcast-studio', p_start: today, p_from: t(h), p_to: t(h + 1) }
    await assert.rejects(rpc('ravi', 'hold_booking', { p_name: 'r', p_phone: '1', ...a }), /in_the_past/)
    const id = await rpc('desk', 'staff_book', { p_name: 'Now', p_method: 'cash', ...a }); assert.equal((await booking(id)).places, 'Podcast Studio')
    await db.query('update locations set open_time=$1, close_time=$2, open_days=$3', [old.open_time, old.close_time, old.open_days])
  },
  async 'history and notes are for staff only; customers cannot use staff functions'() {
    assert.ok((await as('desk', `select * from booking_events where event='changed'`)).length > 5)
    const id = (await all('select id from bookings limit 1'))[0].id; await rpc('desk', 'add_booking_note', { p_booking: id, p_note: 'Likes the window' })
    for (const t of ['booking_events', 'space_blocks']) assert.equal((await as('asha', `select * from ${t}`)).length, 0)
    const s = await space('Board Room')
    for (const [f, a] of [['change_booking', { p_booking: id, p_start: day(1) }], ['add_booking_note', { p_booking: id, p_note: 'x' }], ['set_no_show', { p_booking: id, p_on: true }], ['decide_change', { p_request: id, p_approve: true }], ['block_space', { p_space: s, p_from: at(day(1), 9), p_to: at(day(1), 10), p_reason: 'x' }], ['unblock_space', { p_block: id }], ['report', { p_month: today }]]) {
      await assert.rejects(rpc('asha', f, a), /not_allowed/, f); await assert.rejects(rpc('anon', f, a), /permission denied/, f)
    }
    for (const t of ['booking_events', 'space_blocks', 'change_requests']) await assert.rejects(as('desk', `delete from ${t}`), /permission denied/)
  },
  async 'the report adds up, is for Admin only, and has six months'() {
    await assert.rejects(rpc('desk', 'report', { p_month: today }), /not_allowed/); await assert.rejects(rpc('admin', 'report', { p_month: plus(40) }), /date_invalid/)
    const r = await rpc('admin', 'report', { p_month: today }), { net } = await one(`select sum(case kind when 'invoice' then net_paise else -net_paise end)::int net from invoices`)
    assert.equal(r.income.length, 6); assert.equal(r.income[5].net, net); assert.equal(r.sources.reduce((n, s) => n + s.net, 0), net); assert.equal(r.to, today)
    assert.ok(r.sources.some(s => s.name === 'Other memberships') && r.sources.some(s => s.name === 'Meeting rooms and studio'))
    assert.ok(r.rooms.every(x => x.booked <= x.of && x.hour >= 9 && x.hour < 18 && x.day !== 0)); assert.ok(r.rooms.length % 9 === 0)
    const { unpaid } = await one(`select coalesce(sum(balance_paise),0)::int unpaid from invoice_list where state in ('due','overdue')`); assert.equal(r.unpaid, unpaid)
    const past = await rpc('admin', 'report', { p_month: '2026-03-15' }); assert.equal(past.to, '2026-03-31'); assert.equal(past.previous_to, '2026-02-28')
  },
}
let failed = 0
for (const [name, fn] of Object.entries(tests)) {
  try { await fn(); console.log('ok   ' + name) } catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + String(e.message).split('\n').slice(0, 8).join('\n     ') + '\n     ' + (e.stack?.match(/changes\.mjs:\d+/g) ?? []).slice(0, 2)) }
}
console.log(`${Object.keys(tests).length - failed} passed, ${failed} failed`)
process.exit(failed ? 1 : 0)
