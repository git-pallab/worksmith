import 'server-only'
import { requireAdmin } from './auth'
import { userClient } from './supabase/server'

/** A website text with the time it was last saved, which tells the form if someone else has changed it since. */
export async function editContent(key: string): Promise<{ value: unknown; updated_at: string }> {
  await requireAdmin()
  const { data, error } = await (await userClient()).from('site_content').select('value, updated_at').eq('key', key).single()
  if (error) throw new Error(error.message)
  return data
}
