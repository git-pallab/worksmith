// Applies new files from supabase/migrations to the project in .env.local. Run: npm run db:migrate
import { readdirSync, readFileSync } from 'node:fs'
import { connect, loadEnv } from './env.mjs'

const db = await connect(loadEnv())
try {
  // The same history table the Supabase CLI uses, so either tool can be used later.
  await db.query(`create schema if not exists supabase_migrations;
    create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text)`)
  const done = new Set((await db.query('select version from supabase_migrations.schema_migrations')).rows.map(r => r.version))
  const dir = new URL('../supabase/migrations/', import.meta.url)
  for (const f of readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
    const [, version, name] = f.match(/^(\d+)_(.+)\.sql$/)
    if (done.has(version)) { console.log('already applied ', f); continue }
    const sql = readFileSync(new URL(f, dir), 'utf8')
    await db.query('begin')
    try {
      await db.query(sql)
      await db.query('insert into supabase_migrations.schema_migrations (version, statements, name) values ($1, $2, $3)', [version, [sql], name])
      await db.query('commit')
      console.log('applied         ', f)
    } catch (e) { await db.query('rollback'); throw new Error(`${f}: ${e.message}`) }
  }
  await db.query(`notify pgrst, 'reload schema'`)
} finally { await db.end() }
