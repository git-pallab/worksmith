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
  const role = who === 'anon' || who === 'service_role' ? who : 'authenticated'
  await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [ids[who] ?? ''])
  await tx.exec(`set local role ${role}`)
  return (await tx.query(sql, params)).rows
})
const rpc = async (who, fn, args = {}) => {
  const k = Object.keys(args)
  return (await as(who, `select * from public.${fn}(${k.map((n, i) => `${n} => $${i + 1}`).join(', ')})`, Object.values(args)))
}
const one = async (sql, p) => (await db.query(sql, p)).rows[0]
// The next Tuesday that is at least a week away, plus n days.
const day = n => { const d = new Date(Date.now() + 7 * 864e5); while (d.getUTCDay() !== 2) d.setUTCDate(d.getUTCDate() + 1); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }
const hold = async (who, a) => (await rpc(who, 'hold_booking', { p_name: who, p_phone: '+919876543210', ...a }))[0].hold_booking
const pay = async (id, amt, ref = 'r-' + id) => rpc('service_role', 'confirm_payment', { p_booking: id, p_method: 'demo', p_reference: ref, p_amount_paise: amt ?? (await one('select amount_paise from bookings where id=$1', [id])).amount_paise })
const room = (d, from, to) => ({ p_space_type: 'board-rooms', p_start: d, p_from: from, p_to: to })
const free = async a => (await rpc('anon', 'check_availability', a)).filter(s => s.available).length

const tests = {
  async 'visitors see free desks; day passes and flexible desks share them'() {
    const d = day(0)
    assert.equal(await free({ p_space_type: 'day-passes', p_start: d }), 40)
    await hold('asha', { p_space_type: 'flexible-desks', p_start: d, p_end: day(2), p_quantity: 3 })
    assert.equal(await free({ p_space_type: 'day-passes', p_start: d }), 37)
    assert.equal(await free({ p_space_type: 'day-passes', p_start: day(3) }), 40)
  },
  async 'one room cannot be booked twice, but back-to-back works'() {
    const d = day(1)
    await hold('asha', room(d, '10:00', '12:00'))
    await assert.rejects(hold('ravi', room(d, '11:00', '13:00')), /not_available/)
    await hold('ravi', room(d, '12:00', '14:00'))
  },
  async 'the database itself refuses an overlapping row'() {
    const i = await one('select * from booking_items where active limit 1')
    await assert.rejects(db.query('insert into booking_items (booking_id, space_id, during) values ($1,$2,$3)', [i.booking_id, i.space_id, i.during]), /no_double_booking/)
  },
  async 'price: hours x rate, desk override used, GST worked out inside the price'() {
    const b = await one('select amount_paise, gst_paise from bookings where id=$1', [await hold('ravi', room(day(2), '09:00', '12:00'))])
    assert.equal(b.amount_paise, 540000); assert.equal(b.gst_paise, 2 * Math.round(540000 * 9 / 118))
  },
  async 'price with GST added on top matches what availability shows'() {
    await db.query('update locations set prices_include_gst=false')
    const [q] = await rpc('anon', 'check_availability', room(day(6), '09:00', '11:00'))
    const b = await one('select amount_paise, gst_paise from bookings where id=$1', [await hold('ravi', room(day(6), '09:00', '11:00'))])
    await db.query('update locations set prices_include_gst=true')
    assert.equal(b.amount_paise, 424800); assert.equal(b.gst_paise, 64800); assert.equal(q.total_paise, b.amount_paise)
  },
  async 'closed days, holidays, hours, minimum time and past dates are refused'() {
    const sunday = day(5)
    await assert.rejects(hold('asha', { p_space_type: 'day-passes', p_start: sunday }), /closed_that_day/)
    await db.query(`insert into closures select id, $1, 'Holiday' from locations`, [day(7)])
    await assert.rejects(hold('asha', { p_space_type: 'day-passes', p_start: day(7) }), /closed_that_day/)
    await assert.rejects(hold('asha', room(day(8), '08:00', '10:00')), /outside_hours/)
    await assert.rejects(hold('asha', room(day(8), '10:00', '11:00')), /too_short/)
    await assert.rejects(hold('asha', room(day(8), '10:30', '12:30')), /time_invalid/)
    await assert.rejects(hold('asha', { p_space_type: 'day-passes', p_start: '2026-01-05' }), /in_the_past/)
    await assert.rejects(hold('asha', { p_space_type: 'md-cabins', p_start: day(8) }), /not_bookable/)
  },
  async 'the hour grid shows taken hours, frees expired holds and matches what can be booked'() {
    const d = day(9), slots = async () => (await rpc('anon', 'day_slots', { p_space_type: 'board-rooms', p_day: d }))[0]
    const { open, close } = await one('select extract(hour from open_time)::int as open, extract(hour from close_time)::int as close from locations')
    assert.deepEqual((await slots()).taken, [])
    const id = await hold('asha', room(d, '11:00', '13:00')), s = await slots()
    assert.deepEqual(s.taken, [11, 12]); assert.equal(s.price_paise, 180000); assert.equal(s.capacity, 18)
    for (let h = open; h < close - 1; h++) assert.equal(await free(room(d, `${h}:00`, `${h + 2}:00`)) === 1, ![h, h + 1].some(x => s.taken.includes(x)), `hour ${h}`)
    await db.query(`update bookings set hold_expires_at=now() - interval '1 minute' where id=$1`, [id])
    assert.deepEqual((await slots()).taken, [])
    await db.query(`update bookings set status='cancelled', hold_expires_at=null where id=$1`, [id]); await db.query('update booking_items set active=false where booking_id=$1', [id])
    for (const [type, on, err] of [['board-rooms', day(5), /closed_that_day/], ['day-passes', d, /not_bookable/], ['md-cabins', d, /not_bookable/], ['board-rooms', day(301), /too_far_ahead/]])
      await assert.rejects(rpc('anon', 'day_slots', { p_space_type: type, p_day: on }), err)
  },
  async 'a customer can hold at most three unpaid bookings'() {
    await assert.rejects(hold('ravi', { p_space_type: 'day-passes', p_start: day(8) }), /too_many_holds/)
    await db.query(`update bookings set status='cancelled', hold_expires_at=null where status='held'`); await db.query('update booking_items set active=false')
  },
  async 'a multi-day booking does not charge for closed days'() {
    const b = await one('select amount_paise from bookings where id=$1', [await hold('ravi', { p_space_type: 'flexible-desks', p_start: day(3), p_end: day(6) })])
    assert.equal(b.amount_paise, 150000)
  },
  async 'an expired hold frees the space and can no longer be paid'() {
    const a = { ...room(day(9), '10:00', '12:00') }
    const id = await hold('asha', a)
    await db.query(`update bookings set hold_expires_at = now() - interval '1 minute' where id=$1`, [id])
    assert.equal(await free(a), 1)
    await assert.rejects(pay(id), /hold_expired/)
    await hold('ravi', a)
    assert.equal((await one('select status from bookings where id=$1', [id])).status, 'expired')
  },
  async 'payment must match the price, only the server can confirm, repeats are harmless'() {
    await db.query(`update bookings set status='cancelled', hold_expires_at=null where status='held'`); await db.query('update booking_items set active=false')
    const id = await hold('asha', room(day(10), '10:00', '12:00'))
    await assert.rejects(pay(id, 100), /amount_mismatch/)
    await assert.rejects(rpc('asha', 'confirm_payment', { p_booking: id, p_method: 'demo', p_reference: 'x', p_amount_paise: 360000 }), /permission denied/)
    await pay(id); await pay(id)
    assert.equal((await db.query('select 1 from payments where booking_id=$1', [id])).rows.length, 1)
  },
  async 'customers see and change only their own bookings'() {
    const { id } = await one(`select id from bookings where status='confirmed' and user_id=$1`, [ids.asha])
    for (const t of ['bookings', 'booking_items', 'payments']) assert.equal((await as('ravi', `select * from ${t} where ${t === 'bookings' ? 'id' : 'booking_id'}=$1`, [id])).length, 0)
    await assert.rejects(rpc('ravi', 'request_cancellation', { p_booking: id, p_reason: 'x' }), /cannot_cancel/)
    await assert.rejects(as('asha', `update bookings set amount_paise=0 where id=$1`, [id]), /permission denied/)
    await assert.rejects(as('anon', 'select * from bookings'), /permission denied/)
    for (const [f, a] of [['staff_book', { p_space_type: 'day-passes', p_start: day(10), p_name: 'x', p_method: 'cash' }], ['check_in', { p_booking: id }], ['staff_summary', {}], ['list_people', {}], ['set_user_role', { p_user: ids.asha, p_role: 'admin' }], ['staff_cancel', { p_booking: id, p_reason: 'x' }]])
      await assert.rejects(rpc('asha', f, a), /not_allowed/, f)
  },
  async 'cancellation: request, refund limit, approval frees the room'() {
    const { id } = await one(`select id from bookings where status='confirmed' and user_id=$1`, [ids.asha])
    await rpc('asha', 'request_cancellation', { p_booking: id, p_reason: 'Plans changed' })
    await assert.rejects(rpc('asha', 'request_cancellation', { p_booking: id, p_reason: 'again' }), /already_requested/)
    const [c] = await as('desk', `select id from cancellation_requests where status='pending'`)
    await assert.rejects(rpc('desk', 'decide_cancellation', { p_request: c.id, p_approve: true, p_refund_paise: 360001 }), /refund_too_large/)
    await rpc('desk', 'decide_cancellation', { p_request: c.id, p_approve: true, p_refund_paise: 180000 })
    assert.equal(await free(room(day(10), '10:00', '12:00')), 1)
    assert.equal((await one(`select amount_paise a from payments where kind='refund' and booking_id=$1`, [id])).a, 180000)
  },
  async 'front desk: walk-in, collect payment later once, move desk, staff cancel'() {
    const [{ staff_book: id }] = await rpc('desk', 'staff_book', { p_space_type: 'day-passes', p_start: day(11), p_name: 'Walk In', p_method: 'unpaid' })
    await rpc('desk', 'record_payment', { p_booking: id, p_method: 'upi' })
    await assert.rejects(rpc('desk', 'record_payment', { p_booking: id, p_method: 'upi' }), /already_paid/)
    const item = await one('select * from booking_items where booking_id=$1', [id])
    const to = await one(`select id from spaces where name='Desk F 25'`), wrong = await one(`select id from spaces where name='Desk D 5'`)
    await assert.rejects(rpc('desk', 'move_booking', { p_item: item.id, p_space: wrong.id }), /cannot_move/)
    await rpc('desk', 'move_booking', { p_item: item.id, p_space: to.id })
    const [{ staff_book: id2 }] = await rpc('desk', 'staff_book', { p_space_type: 'day-passes', p_start: day(11), p_name: 'Two', p_method: 'cash' })
    const i2 = await one('select * from booking_items where booking_id=$1', [id2])
    await assert.rejects(rpc('desk', 'move_booking', { p_item: i2.id, p_space: to.id }), /not_available/)
    await rpc('desk', 'staff_cancel', { p_booking: id2, p_reason: 'By phone', p_refund_paise: 50000 })
    await assert.rejects(rpc('desk', 'check_in', { p_booking: id }), /cannot_check_in/)
  },
  async 'only admin edits prices, spaces and hours; the new price is charged'() {
    for (const w of ['desk', 'asha']) {
      await as(w, 'update space_types set price_paise=1'); await as(w, 'update spaces set price_paise=1'); await as(w, `update locations set hold_minutes=60`); await as(w, 'update plans set price_paise=1')
      await assert.rejects(as(w, `insert into spaces (location_id, space_type, name) select id,'meeting-rooms','Hack' from locations`), /row-level security/)
    }
    assert.equal((await db.query('select 1 from space_types where price_paise=1 union all select 1 from spaces where price_paise=1 union all select 1 from plans where price_paise=1')).rows.length, 0)
    await as('admin', `update space_types set price_paise=60000 where slug='day-passes'`)
    assert.equal((await rpc('anon', 'check_availability', { p_space_type: 'day-passes', p_start: day(13) }))[0].total_paise, 60000)
    await as('admin', `insert into spaces (location_id, space_type, name, price_paise) select id,'meeting-rooms','Big Room',90000 from locations`)
  },
  async 'quotes: only the person asked can see and accept; the lead is won'() {
    const lead = (await rpc('service_role', 'submit_lead', { p: { kind: 'quote', name: 'Asha', email: 'asha@test.in', space_type: 'md-cabins', team_size: 4 } }))[0].submit_lead
    const [{ send_quote: q }] = await rpc('desk', 'send_quote', { p_lead: lead, p_description: 'MD Cabin', p_quantity: 1, p_unit_price_paise: 3500000, p_period: 'month', p_valid_until: day(3) })
    assert.equal((await as('ravi', 'select * from quotes')).length, 0); assert.equal((await as('asha', 'select * from quotes')).length, 1)
    assert.equal((await as('asha', 'select * from leads')).length, 0)
    await assert.rejects(rpc('ravi', 'answer_quote', { p_quote: q, p_accept: true }), /cannot_answer/)
    await rpc('asha', 'answer_quote', { p_quote: q, p_accept: true })
    assert.equal((await one('select status from leads where id=$1', [lead])).status, 'won')
  },
  async 'tours: staff confirm a time and the lead moves on'() {
    const lead = (await rpc('service_role', 'submit_lead', { p: { kind: 'tour', name: 'Ravi', email: 'ravi@test.in', tour_date: day(1), tour_window: 'morning' } }))[0].submit_lead
    const t = await one('select id from tours where lead_id=$1', [lead])
    assert.equal((await as('ravi', 'select * from tours')).length, 1); assert.equal((await as('asha', 'select * from tours')).length, 0)
    await assert.rejects(rpc('ravi', 'update_tour', { p_tour: t.id, p_status: 'cancelled' }), /not_allowed/)
    await rpc('desk', 'update_tour', { p_tour: t.id, p_status: 'confirmed', p_at: day(1) + 'T10:00:00+05:30' })
    assert.equal((await one('select status from leads where id=$1', [lead])).status, 'tour_scheduled')
  },
  async 'revenue is shown to admin only; admin cannot remove their own role'() {
    assert.equal((await rpc('desk', 'staff_summary'))[0].staff_summary.month_revenue_paise, null)
    const s = (await rpc('admin', 'staff_summary'))[0].staff_summary
    assert.equal(s.month_revenue_paise, 360000 - 180000 + 50000 + 50000 - 50000); assert.equal(s.occupancy.length, 7)
    await assert.rejects(rpc('admin', 'set_user_role', { p_user: ids.admin, p_role: 'member' }), /cannot_change_own_role/)
    await rpc('admin', 'set_user_role', { p_user: ids.ravi, p_role: 'reception' })
    assert.equal((await rpc('admin', 'list_people')).length, 4)
  },
}
let failed = 0
for (const [name, fn] of Object.entries(tests)) {
  try { await fn(); console.log('ok   ' + name) } catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + e.message.split('\n').slice(0, 6).join('\n     ')) }
}
console.log(`${Object.keys(tests).length - failed} passed, ${failed} failed`)
process.exit(failed ? 1 : 0)
