import assert from 'node:assert/strict'
import { createDb } from './db.mjs'

const db = await createDb()
const ids = {}
for (const [who, role] of [['admin', 'admin'], ['desk', 'reception'], ['asha', 'member'], ['ravi', 'member'], ['tara', 'member']]) {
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
const iso = d => d.toISOString().slice(0, 10)
const today = (await one('select private.today()::text d')).d
const plus = (n, from = today) => { const d = new Date(from); d.setUTCDate(d.getUTCDate() + n); return iso(d) }
const day = n => { const d = new Date(plus(7)); while (d.getUTCDay() !== 2) d.setUTCDate(d.getUTCDate() + 1); return plus(n, iso(d)) }
const GSTIN = '27AAPFU0939F1ZV'
const pay = async id => rpc('service_role', 'confirm_payment', { p_booking: id, p_method: 'demo', p_reference: 'r-' + id, p_amount_paise: (await one('select amount_paise a from bookings where id=$1', [id])).a })
const hold = (who, a) => rpc(who, 'hold_booking', { p_name: who, p_phone: '+919876543210', ...a })
const room = (d, from, to, type = 'meeting-rooms') => ({ p_space_type: type, p_start: d, p_from: from, p_to: to })
const invoice = id => one('select * from invoice_list where id=$1', [id])
const of = id => all(`select * from invoice_list where booking_id=$1 order by created_at, kind desc, number`, [id])
const spaces = async (...names) => (await all('select id from spaces where name = any($1)', [names])).map(r => r.id)
const contract = (o = {}) => ({ email: 'asha@test.in', contact: 'Asha', company: 'Rao Studio', gstin: GSTIN, address: '1 Road, Hyderabad', description: 'MD Cabin', quantity: 1, price_paise: 3500000, start: today, months: 6, room_hours: 4, ...o })
const make = (o, who = 'admin') => rpc(who, 'create_membership', { p: contract(o) })
let main

const tests = {
  async 'a paid booking gets an invoice with correct number, buyer and equal CGST and SGST'() {
    const id = await hold('ravi', room(day(0), '10:00', '12:00'))
    assert.equal((await of(id)).length, 0)
    await rpc('ravi', 'set_booking_billing', { p_booking: id, p_name: 'Ravi Traders', p_gstin: GSTIN.toLowerCase(), p_address: 'Pune' })
    await pay(id); await pay(id)
    const [i, more] = await of(id)
    assert.equal(more, undefined); assert.match(i.number, /^WS\/\d\d-\d\d\/00001$/); assert.ok(i.number.length <= 16)
    assert.equal(i.buyer_name, 'Ravi Traders'); assert.equal(i.buyer_gstin, GSTIN); assert.equal(i.state, 'paid')
    assert.equal(i.total_paise, 120000); assert.equal(i.cgst_paise, Math.round(120000 * 9 / 118)); assert.equal(i.cgst_paise, i.sgst_paise)
    assert.match(i.lines[0].description, /^Meeting Rooms, \d+ \w{3} \d{4}, 10:00 am to 12:00 pm \(booking WS-\d+\)$/)
    const b = await one('select gst_paise from bookings where id=$1', [id]); assert.equal(b.gst_paise, i.cgst_paise * 2)
    await assert.rejects(rpc('ravi', 'set_booking_billing', { p_booking: id, p_name: 'X', p_gstin: null, p_address: null }), /already_invoiced|not_found/)
  },
  async 'billing details are remembered for the next booking; a bad GSTIN is refused'() {
    const id = await hold('ravi', room(day(0), '13:00', '14:00'))
    assert.equal((await one('select billing_gstin g from bookings where id=$1', [id])).g, GSTIN)
    await assert.rejects(rpc('ravi', 'set_booking_billing', { p_booking: id, p_name: 'x', p_gstin: '12345', p_address: 'x' }), /gstin/)
    await assert.rejects(rpc('asha', 'set_booking_billing', { p_booking: id, p_name: 'x', p_gstin: null, p_address: null }), /not_found/)
    await rpc('ravi', 'release_hold', { p_booking: id })
  },
  async 'a refund issues a credit note for exactly the refund'() {
    const id = await rpc('desk', 'staff_book', { ...room(day(1), '10:00', '11:00'), p_name: 'Walk In', p_method: 'cash' })
    await rpc('desk', 'staff_cancel', { p_booking: id, p_reason: 'Phone', p_refund_paise: 30001 })
    const [i, c] = await of(id)
    assert.equal(c.kind, 'credit_note'); assert.match(c.number, /^WSC\//); assert.equal(c.total_paise, 30001); assert.equal(c.credits_id, i.id)
    assert.equal(i.balance_paise, 0); assert.equal(i.state, 'paid'); assert.equal(i.paid_paise, 60000 - 30001)
  },
  async 'an unpaid walk-in has no invoice until it is paid'() {
    const id = await rpc('desk', 'staff_book', { ...room(day(1), '12:00', '13:00'), p_name: 'Later', p_method: 'unpaid', p_billing_name: 'Later Pvt Ltd', p_gstin: GSTIN, p_billing_address: 'Delhi' })
    assert.equal((await of(id)).length, 0)
    await rpc('desk', 'record_payment', { p_booking: id, p_method: 'upi' })
    assert.equal((await of(id))[0].buyer_name, 'Later Pvt Ltd')
  },
  async 'numbers have no gaps, even after a failed attempt'() {
    await assert.rejects(rpc('desk', 'create_invoice', { p: { name: '', lines: [{ description: 'x', quantity: 1, unit_paise: 100 }] } }))
    await rpc('desk', 'create_invoice', { p: { name: 'Next', lines: [{ description: 'x', quantity: 1, unit_paise: 100 }] } })
    const n = (await all(`select number from invoices where kind='invoice' order by number`)).map(r => +r.number.slice(-5))
    assert.deepEqual(n, n.map((_, i) => i + 1))
  },
  async 'issued invoices cannot be edited or deleted by anyone, nor written directly'() {
    for (const w of ['admin', 'desk', 'ravi', 'service_role', 'anon']) for (const q of ['update invoices set total_paise=1', 'delete from invoices', `insert into invoices (number) values ('x')`, 'update invoice_counters set last=0', 'update memberships set price_paise=0', 'update companies set gstin=null'])
      await assert.rejects(as(w, q), /permission denied/, w + ': ' + q)
  },
  async 'customers see only their own invoices and payments'() {
    const mine = await as('ravi', 'select * from invoice_list'); assert.ok(mine.length && mine.every(i => i.user_id === ids.ravi))
    assert.ok((await as('ravi', 'select * from payments')).length); assert.equal((await as('asha', 'select * from invoice_list')).length, 0); assert.equal((await as('asha', 'select * from payments')).length, 0)
    await assert.rejects(as('anon', 'select * from invoice_list'), /permission denied/)
    const id = await rpc('desk', 'create_invoice', { p: { name: 'Tara', email: 'Tara@test.in', lines: [{ description: 'Locker', quantity: 2, unit_paise: 50000 }] } })
    const [t] = await as('tara', 'select * from invoice_list'); assert.equal(t.id, id); assert.equal(t.total_paise, 118000); assert.equal(t.state, 'due')
  },
  async 'contract: admin only, one desk cannot be promised twice, nothing billed before acceptance'() {
    await assert.rejects(make({}, 'desk'), /not_allowed/); await assert.rejects(make({}, 'asha'), /not_allowed/)
    main = await make({ spaces: await spaces('MD Cabin 1') })
    await assert.rejects(make({ email: 'x@test.in', spaces: await spaces('MD Cabin 1') }), /space_taken/)
    await assert.rejects(make({ email: 'x@test.in', spaces: await spaces('Meeting Room 1') }), /space_invalid/)
    assert.equal((await all(`select 1 from companies where name='Rao Studio'`)).length, 1, 'failed attempts leave nothing behind')
    assert.equal((await one('select count(*)::int n from invoices where membership_id=$1', [main])).n, 0)
    await rpc('admin', 'run_billing'); assert.equal((await one('select count(*)::int n from invoices where membership_id=$1', [main])).n, 0)
  },
  async 'only the owner can accept; the first invoice follows at once and is not repeated'() {
    await assert.rejects(rpc('ravi', 'accept_contract', { p_membership: main, p_name: 'Ravi' }), /not_allowed/)
    await assert.rejects(rpc('desk', 'accept_contract', { p_membership: main, p_name: 'Desk' }), /not_allowed/)
    await rpc('asha', 'accept_contract', { p_membership: main, p_name: 'Asha Rao' })
    await assert.rejects(rpc('asha', 'accept_contract', { p_membership: main, p_name: 'Asha Rao' }), /contract_closed/)
    assert.equal(await rpc('admin', 'run_billing'), 0)
    const [i, more] = await all('select * from invoice_list where membership_id=$1', [main]); assert.equal(more, undefined)
    assert.equal(i.net_paise, 3500000); assert.equal(i.total_paise, 4130000); assert.equal(i.buyer_gstin, GSTIN); assert.equal(i.buyer_email, 'asha@test.in')
    assert.equal((await as('asha', 'select * from invoice_list')).length, 1); assert.equal((await as('ravi', 'select * from memberships')).length, 0)
  },
  async 'monthly billing catches up, follows the calendar and stops at the end'() {
    const start = plus(-100), id = await make({ email: 'late@test.in', company: 'Late Co', start, months: 3, gstin: null })
    await assert.rejects(rpc('admin', 'accept_contract', { p_membership: id, p_name: 'Late' }), /membership_ended/)
    const id2 = await make({ email: 'late@test.in', company: 'Late Co', start, months: 12, gstin: null })
    await rpc('admin', 'accept_contract', { p_membership: id2, p_name: 'Late' })
    const p = await all('select period_start::text s, period_end::text e from invoices where membership_id=$1 order by 1', [id2])
    assert.equal(p.length, 4); assert.equal(p[0].s, start); for (let k = 1; k < p.length; k++) assert.equal(p[k].s, plus(1, p[k - 1].e))
    assert.ok(p.at(-1).s <= today && p.at(-1).e >= today)
    await rpc('admin', 'end_membership', { p_membership: id2, p_on: today, p_reason: 'Moved' }); assert.equal(await rpc('admin', 'run_billing'), 0)
  },
  async 'one failing membership does not stop the others'() {
    const a = await make({ email: 'bad@test.in', company: 'Bad', price_paise: 100000000, quantity: 1000 }), b = await make({ email: 'good@test.in', company: 'Good' })
    for (const x of [a, b]) await db.query(`update memberships set status='active', accepted_at=now(), accepted_name='x' where id=$1`, [x])
    assert.equal(await rpc('admin', 'run_billing'), 1); await db.query(`update memberships set status='cancelled' where id=$1`, [a])
    await assert.rejects(rpc('desk', 'run_billing'), /not_allowed/)
  },
  async 'invoice payments: part payment, TDS, limits, and online payment only by the server'() {
    const { id } = await one('select id from invoices where membership_id=$1', [main])
    await assert.rejects(rpc('desk', 'record_invoice_payment', { p_invoice: id, p_method: 'upi', p_amount_paise: 4130001 }), /amount_too_high/)
    await assert.rejects(rpc('asha', 'record_invoice_payment', { p_invoice: id, p_method: 'upi', p_amount_paise: 1 }), /not_allowed/)
    await rpc('desk', 'record_invoice_payment', { p_invoice: id, p_method: 'tds', p_amount_paise: 350000 })
    const online = (amt, who = 'service_role') => rpc(who, 'confirm_invoice_payment', { p_invoice: id, p_method: 'demo', p_reference: 'o1', p_amount_paise: amt })
    await assert.rejects(online(3780000, 'asha'), /permission denied/); await assert.rejects(online(100), /amount_mismatch/)
    assert.equal((await invoice(id)).state, 'due')
    await online(3780000); await online(3780000)
    assert.equal((await invoice(id)).state, 'paid'); assert.equal((await one('select count(*)::int n from payments where invoice_id=$1', [id])).n, 2)
  },
  async 'credit notes: admin only, never above the invoice, overpaid money is returned'() {
    const { id } = await one('select id from invoices where membership_id=$1', [main])
    const credit = (amt, who = 'admin', m = null) => rpc(who, 'credit_invoice', { p_invoice: id, p_amount_paise: amt, p_reason: 'Goodwill', p_refund_method: m })
    await assert.rejects(credit(100, 'desk'), /not_allowed/); await assert.rejects(credit(4130001), /credit_too_large/)
    await credit(1000000); assert.equal((await invoice(id)).state, 'refund_due')
    await rpc('admin', 'refund_invoice', { p_invoice: id, p_method: 'upi' }); assert.equal((await invoice(id)).state, 'paid')
    await assert.rejects(rpc('admin', 'refund_invoice', { p_invoice: id, p_method: 'upi' }), /nothing_to_refund/)
    await credit(3130000, 'admin', 'bank_transfer'); assert.equal((await invoice(id)).state, 'credited'); await assert.rejects(credit(1), /credit_too_large/)
    const b = await one(`select id from invoices where booking_id is not null and kind='invoice' limit 1`)
    await assert.rejects(rpc('admin', 'credit_invoice', { p_invoice: b.id, p_amount_paise: 100, p_reason: 'x' }), /use_cancellation/)
  },
  async 'wrong details: reissue credits the old invoice and moves the payment'() {
    const o = await one(`select * from invoice_list where buyer_name='Later Pvt Ltd'`)
    await assert.rejects(rpc('desk', 'reissue_invoice', { p_invoice: o.id, p_name: 'x', p_gstin: null, p_address: null }), /not_allowed/)
    const n = await invoice(await rpc('admin', 'reissue_invoice', { p_invoice: o.id, p_name: 'Correct Ltd', p_gstin: null, p_address: 'Delhi' }))
    assert.equal(n.state, 'paid'); assert.equal(n.buyer_name, 'Correct Ltd'); assert.equal(n.buyer_gstin, null); assert.equal(n.total_paise, o.total_paise)
    const old = await invoice(o.id); assert.equal(old.state, 'replaced'); assert.equal(old.balance_paise, 0); assert.equal(old.buyer_name, 'Later Pvt Ltd')
    await assert.rejects(rpc('admin', 'reissue_invoice', { p_invoice: o.id, p_name: 'x', p_gstin: null, p_address: null }), /not_found/)
    await rpc('desk', 'staff_cancel', { p_booking: o.booking_id, p_reason: 'x', p_refund_paise: 60000 }); assert.equal((await invoice(n.id)).state, 'credited')
  },
  async 'team: owner adds and removes people; the team sees hours but not prices'() {
    await assert.rejects(rpc('ravi', 'add_team_member', { p_company: (await one('select company_id c from memberships where id=$1', [main])).c, p_email: 'ravi@test.in' }), /not_allowed/)
    const { c } = await one('select company_id c from memberships where id=$1', [main])
    await rpc('asha', 'add_team_member', { p_company: c, p_email: 'Tara@Test.in', p_name: 'Tara' })
    await assert.rejects(rpc('asha', 'add_team_member', { p_company: c, p_email: 'late@test.in' }), /already_in_team/)
    assert.equal((await rpc('tara', 'room_hours'))[0].included, 4); assert.equal((await as('tara', 'select * from memberships')).length, 0)
    assert.equal((await as('tara', 'select * from invoices where company_id is not null')).length, 0)
    await assert.rejects(rpc('tara', 'remove_team_member', { p_company: c, p_email: 'asha@test.in' }), /not_allowed/); await assert.rejects(rpc('asha', 'remove_team_member', { p_company: c, p_email: 'asha@test.in' }), /not_found/)
    assert.equal((await rpc('ravi', 'room_hours')).length, 0)
  },
  async 'included hours: free booking, shared limit, returned on cancellation, right rooms only'() {
    const d = day(2), use = async (who, a) => { const id = await hold(who, a); await rpc(who, 'use_included_hours', { p_booking: id }); return id }
    const a = await use('tara', room(d, '09:00', '12:00')); const b = await one('select * from bookings where id=$1', [a])
    assert.equal(b.status, 'confirmed'); assert.equal(b.amount_paise, 0); assert.equal(b.covered_hours, 3); assert.equal((await of(a)).length, 0)
    const h = await hold('asha', room(d, '12:00', '14:00'))
    await assert.rejects(rpc('asha', 'use_included_hours', { p_booking: h }), /not_enough_hours/); await assert.rejects(rpc('tara', 'use_included_hours', { p_booking: h }), /hold_expired/)
    await rpc('desk', 'staff_cancel', { p_booking: a, p_reason: 'x' }); await rpc('asha', 'use_included_hours', { p_booking: h })
    await assert.rejects(use('asha', room(day(3), '09:00', '11:00', 'board-rooms')), /hours_not_allowed/); await assert.rejects(use('ravi', room(day(3), '09:00', '10:00')), /no_membership/)
    const s = await rpc('desk', 'staff_book', { ...room(d, '15:00', '17:00'), p_name: 'Tara', p_method: 'membership', p_email: 'TARA@test.in' }); assert.equal((await one('select covered_hours h from bookings where id=$1', [s])).h, 2)
    await assert.rejects(rpc('desk', 'staff_book', { ...room(d, '17:00', '18:00'), p_name: 'Tara', p_method: 'membership', p_email: 'tara@test.in' }), /not_enough_hours/)
    assert.equal((await rpc('tara', 'room_hours', { p_on: d }))[0].used, 4); assert.equal((await rpc('tara', 'room_hours', { p_on: plus(70) }))[0].used, 0)
  },
  async 'renewal: new price only from the new term; early end frees the space'() {
    await assert.rejects(rpc('desk', 'renew_membership', { p_membership: main, p_months: 6, p_price_paise: 1 }), /not_allowed/)
    const before = await one('select end_date::text e from memberships where id=$1', [main])
    await rpc('admin', 'renew_membership', { p_membership: main, p_months: 6, p_price_paise: 4000000 })
    const m = await one('select *, end_date::text e, new_price_from::text f from memberships where id=$1', [main])
    assert.equal(m.price_paise, 3500000); assert.equal(m.f, plus(1, before.e)); assert.equal(m.months, 12)
    await assert.rejects(rpc('admin', 'renew_membership', { p_membership: main, p_months: 6, p_price_paise: 1 }), /already_renewed/)
    await assert.rejects(make({ email: 'x@test.in', start: plus(5, before.e), spaces: await spaces('MD Cabin 1') }), /space_taken/)
    // Move the whole contract eight months back, so the new term has begun.
    await db.query(`update memberships set start_date=(start_date - interval '8 months')::date, new_price_from=(new_price_from - interval '8 months')::date where id=$1`, [main])
    await rpc('admin', 'run_billing')
    // The invoice for the month starting today was issued before the renewal, so it keeps the old price.
    const months = await all(`select net_paise n, period_start >= (select new_price_from from memberships where id=$1) as later from invoices where membership_id=$1 and kind='invoice' and period_start <> $2`, [main, today])
    assert.ok(months.some(x => x.later) && months.some(x => !x.later)); assert.ok(months.every(x => x.n === (x.later ? 4000000 : 3500000)))
    await assert.rejects(rpc('admin', 'end_membership', { p_membership: main, p_on: plus(-1), p_reason: 'x' }), /end_date_invalid/)
    await rpc('admin', 'end_membership', { p_membership: main, p_on: plus(3), p_reason: 'Moved out' })
    await make({ email: 'x@test.in', company: 'New Co', start: plus(4), spaces: await spaces('MD Cabin 1') })
  },
  async 'quotes: monthly ones become a membership, others an invoice, each only once'() {
    const lead = await rpc('service_role', 'submit_lead', { p: { kind: 'quote', name: 'Q', email: 'q@test.in', space_type: 'md-cabins', team_size: 4 } })
    const quote = async period => { const q = await rpc('desk', 'send_quote', { p_lead: lead, p_description: 'x', p_quantity: 1, p_unit_price_paise: 350000, p_period: period, p_valid_until: plus(3) }); return q }
    const m = await quote('month'), w = await quote('week'), inv = q => rpc('desk', 'create_invoice', { p: { quote: q, name: 'Q', lines: [{ description: 'Week', quantity: 1, unit_paise: 350000 }] } })
    await assert.rejects(make({ email: 'q@test.in', quote: m }), /quote_not_ready/); await db.query(`update quotes set status='accepted'`)
    await make({ email: 'q@test.in', quote: m }); await assert.rejects(make({ email: 'q@test.in', quote: m }), /quote_used/)
    await assert.rejects(inv(m), /quote_not_ready/); await inv(w); await assert.rejects(inv(w), /quote_used/)
  },
  async 'settings: only admin can change GST details; they appear on new invoices only'() {
    await as('desk', `update locations set gstin='${GSTIN}'`); assert.equal((await one('select gstin g from locations')).g, null)
    await as('admin', `update locations set gstin='${GSTIN}', legal_name='Worksmith LLP', invoice_prefix='ABC'`)
    await assert.rejects(as('admin', `update locations set invoice_prefix='TOOLONG'`), /invoice_prefix/)
    const i = await invoice(await rpc('desk', 'create_invoice', { p: { name: 'New', lines: [{ description: 'x', quantity: 1, unit_paise: 101 }] } }))
    assert.equal(i.seller.gstin, GSTIN); assert.match(i.number, /^ABC\/\d\d-\d\d\/00001$/); assert.equal(i.total_paise, 101 + 2 * 9)
    assert.equal((await all(`select 1 from invoices where seller->>'gstin' is null`)).length > 0, true)
    assert.equal((await all('select 1 from invoices where total_paise <> net_paise + cgst_paise + sgst_paise')).length, 0)
  },
  async 'staff home shows overdue invoices and memberships ending soon'() {
    await db.query(`update invoices set due_on = $1 where buyer_name='Tara'`, [plus(-1)])
    const s = await rpc('desk', 'staff_summary'); assert.equal(s.overdue_invoices, 1); assert.ok(s.memberships_ending >= 1)
    assert.equal(s.occupancy.find(o => o.name === 'MD Cabins').booked, 1)
  },
}
let failed = 0
for (const [name, fn] of Object.entries(tests)) {
  try { await fn(); console.log('ok   ' + name) } catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + e.message.split('\n').slice(0, 6).join('\n     ') + '\n     ' + e.stack.split('\n').find(l => /billing\.mjs/.test(l))?.trim()) }
}
console.log(`${Object.keys(tests).length - failed} passed, ${failed} failed`)
process.exit(failed ? 1 : 0)
