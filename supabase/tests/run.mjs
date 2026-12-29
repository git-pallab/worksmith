import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createDb } from './db.mjs'

const db = await createDb()
const ids = { admin: crypto.randomUUID(), reception: crypto.randomUUID(), member: crypto.randomUUID() }
for (const [role, id] of Object.entries(ids)) {
  await db.query('insert into auth.users values ($1, $2)', [id, role + '@test.in'])
  await db.query('update public.profiles set role = $1 where id = $2', [role, id])
}
const as = (role, uid, sql, params) => db.transaction(async tx => {
  await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid ?? ''])
  await tx.exec(`set local role ${role}`)
  return tx.query(sql, params)
})
const submit = (p, role = 'service_role') => as(role, null, 'select public.submit_lead($1::jsonb) id', [JSON.stringify(p)])
const base = { kind: 'quote', name: 'Test Person', email: 'Test@Example.com', space_type: 'md-cabins', team_size: 4 }
const tests = {
  async 'a quote is saved with a lowercase email and a created event'() {
    const id = (await submit(base)).rows[0].id
    const { rows: [l] } = await db.query('select * from leads where id=$1', [id])
    assert.equal(l.email, 'test@example.com'); assert.equal(l.status, 'new')
    assert.equal((await db.query(`select 1 from lead_events where lead_id=$1 and event='created'`, [id])).rows.length, 1)
  },
  async 'how long and WhatsApp permission are saved, and stay off unless given'() {
    const get = async p => (await db.query('select term, whatsapp_ok from leads where id=$1', [(await submit(p)).rows[0].id])).rows[0]
    assert.deepEqual(await get({ ...base, email: 'term@x.in', term: '6 months', whatsapp_ok: true }), { term: '6 months', whatsapp_ok: true })
    assert.deepEqual(await get({ ...base, email: 'term2@x.in' }), { term: null, whatsapp_ok: false })
  },
  async 'a tour request creates a tour'() {
    const id = (await submit({ ...base, kind: 'tour', email: 't@x.in', tour_date: '2027-01-05', tour_window: 'morning' })).rows[0].id
    assert.equal((await db.query('select status from tours where lead_id=$1', [id])).rows[0].status, 'requested')
  },
  async 'a tour without a date saves nothing'() {
    await assert.rejects(submit({ ...base, kind: 'tour', email: 'nodate@x.in' }))
    assert.equal((await db.query(`select 1 from leads where email='nodate@x.in'`)).rows.length, 0)
  },
  async 'an unknown space type is refused'() { await assert.rejects(submit({ ...base, email: 'a@x.in', space_type: 'nope' }), /foreign key/) },
  async 'the sixth request in an hour from one email is refused'() {
    for (let i = 0; i < 5; i++) await submit({ ...base, email: 'spam@x.in' })
    await assert.rejects(submit({ ...base, email: 'SPAM@x.in' }), /too_many_requests/)
  },
  async 'browsers cannot call submit_lead or write leads directly'() {
    for (const r of ['anon', 'authenticated']) {
      await assert.rejects(submit(base, r), /permission denied/)
      await assert.rejects(as(r, ids.member, 'delete from leads'), /permission denied/)
    }
  },
  async 'visitors cannot read leads; members see none; staff see them'() {
    await assert.rejects(as('anon', null, 'select * from leads'), /permission denied/)
    for (const t of ['leads', 'tours', 'lead_events']) {
      assert.equal((await as('authenticated', ids.member, `select * from ${t}`)).rows.length, 0)
      assert.ok((await as('authenticated', ids.reception, `select * from ${t}`)).rows.length > 0)
    }
  },
  async 'members cannot make themselves admin'() {
    await assert.rejects(as('authenticated', ids.member, `update profiles set role='admin' where id=$1`, [ids.member]), /permission denied/)
    await as('authenticated', ids.member, `update profiles set full_name='x' where id<>$1`, [ids.member])
    assert.equal((await db.query(`select 1 from profiles where full_name='x'`)).rows.length, 0)
  },
  async 'a staff status change is logged with who did it; members change nothing'() {
    const id = (await submit({ ...base, email: 'log@x.in' })).rows[0].id
    assert.equal((await as('authenticated', ids.member, `update leads set status='won' where id=$1`, [id])).affectedRows, 0)
    await as('authenticated', ids.reception, `update leads set status='contacted' where id=$1`, [id])
    const { rows: [e] } = await db.query(`select * from lead_events where lead_id=$1 and event='status_changed'`, [id])
    assert.equal(e.actor, ids.reception); assert.equal(e.detail.to, 'contacted')
  },
  async 'the public can read space types, and they match the website'() {
    const { rows } = await as('anon', null, 'select slug, checkout from space_types order by sort')
    const src = readFileSync(new URL('../../src/lib/spaces.ts', import.meta.url), 'utf8')
    const site = [...src.matchAll(/slug: '([^']+)'.*?checkout: '([^']+)'/gs)].map(m => ({ slug: m[1], checkout: m[2] }))
    assert.deepEqual(rows, site)
  },
}
let failed = 0
for (const [name, fn] of Object.entries(tests)) {
  try { await fn(); console.log('ok   ' + name) } catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + e.message) }
}
console.log(`${Object.keys(tests).length - failed} passed, ${failed} failed`)
process.exit(failed ? 1 : 0)
