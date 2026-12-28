import 'server-only'
import { createServerClient } from '@supabase/ssr'
import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'

function need(name: 'SUPABASE_URL' | 'SUPABASE_PUBLISHABLE_KEY' | 'SUPABASE_SECRET_KEY') {
  const value = process.env[name]
  if (!value) throw new Error(`${name} is missing. Add it to .env.local (see .env.example).`)
  return value
}

/** Acts as the signed-in person; the database's row rules decide what they can see. */
export async function userClient() {
  const store = await cookies()
  return createServerClient(need('SUPABASE_URL'), need('SUPABASE_PUBLISHABLE_KEY'), {
    cookies: {
      getAll: () => store.getAll(),
      setAll: list => {
        try { for (const { name, value, options } of list) store.set(name, value, options) }
        catch { /* Pages cannot set cookies; src/proxy.ts refreshes the session instead. */ }
      },
    },
  })
}

/** A visitor with no session, for public prices and availability. */
export const publicClient = () => createClient(need('SUPABASE_URL'), need('SUPABASE_PUBLISHABLE_KEY'), { auth: { persistSession: false } })

/** Skips every row rule. Only call after checking who is asking. */
export const adminClient = () => createClient(need('SUPABASE_URL'), need('SUPABASE_SECRET_KEY'), { auth: { persistSession: false, autoRefreshToken: false } })
