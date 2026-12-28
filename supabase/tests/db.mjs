// An in-memory Postgres with just enough of Supabase around it to run our migrations.
import { PGlite } from '@electric-sql/pglite'
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist'
import { readdirSync, readFileSync } from 'node:fs'

export async function createDb() {
  const db = await PGlite.create({ extensions: { btree_gist } })
  await db.exec(`
    create role anon nologin; create role authenticated nologin;
    create role service_role nologin bypassrls;
    create schema extensions; create schema auth; grant usage on schema auth, public to anon, authenticated, service_role;
    create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    -- Supabase's own open defaults, so the tests prove our revokes work.
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant all on functions to anon, authenticated, service_role;`)
  const dir = new URL('../migrations/', import.meta.url)
  for (const f of readdirSync(dir).filter(f => f.endsWith('.sql')).sort())
    await db.exec(readFileSync(new URL(f, dir), 'utf8')).catch(e => { console.log('Migration ' + f + ' failed: ' + e.message, e.position ?? '', e.where ?? ''); process.exit(1) })
  return db
}
