import assert from 'node:assert/strict'
import { createDb } from './db.mjs'

const db = await createDb()
const ids = {}
for (const [who, role] of [['admin', 'admin'], ['desk', 'reception'], ['asha', 'member']]) {
  ids[who] = crypto.randomUUID()
  await db.query('insert into auth.users values ($1, $2)', [ids[who], who + '@test.in'])
  await db.query('update public.profiles set role = $1 where id = $2', [role, ids[who]])
}
const as = (who, sql, params = []) => db.transaction(async tx => {
  await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [ids[who] ?? ''])
  await tx.exec(`set local role ${who === 'anon' ? 'anon' : 'authenticated'}`)
  return (await tx.query(sql, params)).rows
})
const doc = '{"type":"doc","content":[]}'
const add = (slug, { published = true, at = `now() - interval '1 day'`, who = 'admin' } = {}) => as(who, `insert into posts (slug, title, excerpt, cover, body, published, published_at) values ($1, 'T', 'E', '/images/a.webp', $2, $3, ${at}) returning id`, [slug, doc, published])
const sees = async (who, slug) => (await as(who, 'select 1 from posts where slug = $1', [slug])).length === 1

const tests = {
  async 'the WordPress posts and texts are there, and public'() {
    const p = await as('anon', 'select slug, body from posts order by slug'); assert.equal(p.length, 3)
    assert.ok(JSON.stringify(p.find(x => x.slug.startsWith('hot-desk'))).includes('"tableHeader"'), 'the comparison table')
    assert.equal((await as('anon', 'select key from site_content')).length, 5)
  },
  async 'drafts and scheduled posts are visible to Admin only'() {
    await add('draft', { published: false, at: 'null' }); await add('later', { at: `now() + interval '1 day'` }); await add('live')
    for (const w of ['anon', 'asha', 'desk']) assert.deepEqual([await sees(w, 'draft'), await sees(w, 'later'), await sees(w, 'live')], [false, false, true], w)
    assert.deepEqual([await sees('admin', 'draft'), await sees('admin', 'later')], [true, true])
  },
  async 'only Admin writes'() {
    for (const w of ['asha', 'desk']) {
      await assert.rejects(add('by-' + w, { who: w }), /row-level security/)
      assert.equal((await as(w, `update posts set title = 'x' returning id`)).length, 0); assert.equal((await as(w, 'delete from posts returning id')).length, 0)
      assert.equal((await as(w, `update site_content set value = '[]' returning key`)).length, 0)
    }
    for (const q of [`insert into posts (slug, title, body) values ('x', 'x', '${doc}')`, `update posts set title = 'x'`, 'delete from posts', `update site_content set value = '[]'`, `insert into post_redirects values ('x', gen_random_uuid())`]) await assert.rejects(as('anon', q), /permission denied/, q)
    await assert.rejects(as('admin', 'delete from post_redirects'), /permission denied/); await assert.rejects(as('admin', 'delete from site_content'), /permission denied/)
    assert.equal((await as('admin', `update site_content set value = '[]' where key = 'faqs' returning key`)).length, 1)
  },
  async 'a changed address keeps the old one working, but not for drafts'() {
    const [{ id }] = await add('one'), old = async () => (await as('anon', 'select slug from post_redirects where post_id = $1 order by slug', [id])).map(r => r.slug).join()
    const move = s => as('admin', 'update posts set slug = $2 where id = $1', [id, s])
    await move('two'); assert.equal(await old(), 'one'); await move('three'); assert.equal(await old(), 'one,two'); await move('one'); assert.equal(await old(), 'three,two', 'moving back removes the loop')
    await add('two'); assert.equal(await old(), 'three', 'a new post may take an old address')
    const [d] = await add('secret', { published: false, at: 'null' }); await as('admin', `update posts set slug = 'secret-2' where id = $1`, [d.id]); assert.equal((await as('anon', `select 1 from post_redirects where slug = 'secret'`)).length, 0)
  },
  async 'a live post cannot be deleted, a draft can'() {
    const [{ id }] = await add('bin'), del = () => as('admin', 'delete from posts where id = $1 returning id', [id])
    assert.equal((await del()).length, 0); await as('admin', 'update posts set published = false where id = $1', [id]); assert.equal((await del()).length, 1)
  },
  async 'wrong values are refused'() {
    for (const s of ['Upper', 'a b', '-a', 'a--b', '../x', '']) await assert.rejects(add(s), /check constraint/, s)
    await assert.rejects(add('live'), /unique|duplicate/)
    await assert.rejects(as('admin', `insert into posts (slug, title, body, published) values ('nodate', 'x', '${doc}', true)`), /check constraint/)
    await assert.rejects(as('admin', `insert into posts (slug, title, body) values ('nodoc', 'x', '"<script>"')`), /check constraint/)
  },
  async 'every edit changes the time used to notice two people editing'() {
    const [{ id, updated_at: a }] = await as('admin', `select id, updated_at from posts where slug = 'live'`); const [{ updated_at: b }] = await as('admin', `update posts set title = 'New' where id = $1 returning updated_at`, [id]); assert.ok(b > a)
  },
}
let failed = 0
for (const [name, fn] of Object.entries(tests)) {
  try { await fn(); console.log('ok   ' + name) } catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + e.message.split('\n').slice(0, 6).join('\n     ') + '\n     ' + e.stack.split('\n').find(l => /content\.mjs/.test(l))?.trim()) }
}
console.log(`${Object.keys(tests).length - failed} passed, ${failed} failed`)
process.exit(failed ? 1 : 0)
