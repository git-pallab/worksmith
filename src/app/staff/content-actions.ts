'use server'

import { randomUUID } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { getMe } from '@/lib/auth'
import { contactSchema, isSlug, legalPages, socials } from '@/lib/content'
import { done, text } from '@/lib/form'
import { fmtBoth } from '@/lib/format'
import { normalizePhone } from '@/lib/lead-schema'
import { explain, type Result } from '@/lib/result'
import { cleanDoc, plainText, safeImage, shorten, slugify } from '@/lib/rich-text'
import { plans } from '@/lib/site'
import { adminClient, userClient } from '@/lib/supabase/server'

// The database lets only Admin change posts and website texts.

const stale = 'Someone else saved this page after you opened it. Copy your changes, reload the page and add them again.'
const published = async (ok: string) => { revalidatePath('/', 'layout'); revalidatePath('/sitemap.xml'); return done(null, ok) }
const parse = (f: FormData, k: string): unknown => { try { return JSON.parse(String(f.get(k))) } catch { return null } }

// Addresses that belong to other pages.
const taken = new Set(['about-us', 'facilities', 'pricing', 'contact-us', 'booking-space', 'book-a-tour', 'get-quote', 'blog', 'login', 'checkout', 'account', 'staff', 'api', 'demo', 'images', 'icons', 'category', 'author', 'tag', 'feed', 'sample-page', 'privacy-policy', 'terms-conditions'])

export async function savePost(_: Result, f: FormData): Promise<Result> {
  const id = text(f, 'id'), act = text(f, 'do'), title = text(f, 'title', 200), slug = slugify(text(f, 'slug', 200) || title), body = cleanDoc(parse(f, 'body')), at = text(f, 'at'), cover = safeImage(f.get('cover')) 
  if (!title) return { error: 'Enter a title.' }
  if (!body) return { error: 'The text could not be read. Please reload the page and try again.' }
  if (!isSlug(slug)) return { error: 'The address needs English letters or numbers.' }
  if (taken.has(slug)) return { error: 'This address belongs to another page. Please choose a different one.' }
  if (at && !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(at)) return { error: 'Choose a valid date and time.' }
  const words = plainText(body).trim(), excerpt = text(f, 'excerpt', 300) || shorten(words), live = act === 'publish'
  if (live && !words) return { error: 'Write the post before you publish it.' }
  if (live && !cover) return { error: 'Add a cover picture before you publish. The blog list and the homepage show it.' }
  const when = at ? `${at}:00+05:30` : live ? new Date().toISOString() : null
  const values = { title, slug, excerpt, cover, cover_alt: text(f, 'cover_alt', 200), body, published: live, published_at: when }
  const db = await userClient()
  const r = id ? await db.from('posts').update(values).eq('id', id).eq('updated_at', text(f, 'updated_at')).select('id') : await db.from('posts').insert({ ...values, created_by: (await getMe())?.id }).select('id')
  if (r.error) return { error: r.error.code === '23505' ? 'Another post already uses this address.' : explain(r.error) }
  if (!r.data.length) return { error: (await getMe())?.role === 'admin' ? stale : 'You do not have permission to change this.' }
  const ok = !live ? 'Saved as a draft. It is not on the website.' : new Date(when!) > new Date() ? `Scheduled for ${fmtBoth(when!)}.` : 'Saved. It is on the website.'
  const result = await published(ok)
  if (!id) redirect(`/staff/website/posts/${r.data[0].id}/`)
  return result
}
export async function deletePost(_: Result, f: FormData): Promise<Result> {
  const { data, error } = await (await userClient()).from('posts').delete().eq('id', f.get('id')).select('id')
  if (error) return { error: explain(error) }
  if (!data.length) return { error: 'Take the post off the website first.' }
  await published('Deleted.')
  redirect('/staff/website/')
}

const kinds: [string, string, (b: Buffer) => boolean][] = [
  ['webp', 'image/webp', b => b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP'],
  ['jpg', 'image/jpeg', b => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff],
  ['png', 'image/png', b => b.toString('latin1', 1, 4) === 'PNG'],
]
/** Stores a picture that the browser has already made smaller. */
export async function uploadImage(f: FormData): Promise<{ url?: string; error?: string }> {
  if ((await getMe())?.role !== 'admin') return { error: 'You do not have permission to do that.' }
  const file = f.get('file')
  if (!(file instanceof File) || !file.size || file.size > 1_900_000) return { error: 'This picture is too large. Please choose a smaller one.' }
  const bytes = Buffer.from(await file.arrayBuffer()), kind = kinds.find(k => k[2](bytes))
  if (!kind) return { error: 'Choose a JPG, PNG or WebP picture.' }
  const store = adminClient().storage.from('content'), path = `${new Date().getFullYear()}/${randomUUID()}.${kind[0]}`
  const { error } = await store.upload(path, bytes, { contentType: kind[1], cacheControl: '31536000' })
  if (error) { console.error('Picture not saved:', error.message); return { error: 'The picture could not be saved. Please try again.' } }
  return { url: store.getPublicUrl(path).data.publicUrl }
}

async function saveContent(f: FormData, key: string, value: object): Promise<Result> {
  const { data, error } = await (await userClient()).from('site_content').update({ value }).eq('key', key).eq('updated_at', text(f, 'updated_at')).select('key')
  if (error) return { error: explain(error) }
  if (!data.length) return { error: (await getMe())?.role === 'admin' ? stale : 'You do not have permission to change this.' }
  return published('Saved. The website is updated.')
}
const faqRows = z.array(z.object({ q: z.string().trim().min(1).max(300), a: z.string().trim().min(1).max(3000) })).min(1).max(50)
export async function saveFaqs(_: Result, f: FormData): Promise<Result> {
  const v = faqRows.safeParse(parse(f, 'faqs'))
  return v.success ? saveContent(f, 'faqs', v.data) : { error: 'Every question needs a question and an answer, and at least one question must stay.' }
}
export async function savePlanTexts(_: Result, f: FormData): Promise<Result> {
  const value = Object.fromEntries(plans.map(({ priceKey: k }) => [k, { name: text(f, `${k}-name`, 80), text: text(f, `${k}-text`, 200), items: text(f, `${k}-items`, 4000).split('\n').map(s => s.trim().slice(0, 160)).filter(Boolean).slice(0, 20) }]))
  if (Object.values(value).some(p => !p.name || !p.items.length)) return { error: 'Every plan needs a name and at least one feature.' }
  return saveContent(f, 'plans', value)
}
export async function saveContact(_: Result, f: FormData): Promise<Result> {
  const v = contactSchema.parse(Object.fromEntries(Object.keys(contactSchema.shape).map(k => [k, text(f, k, 400)])))
  if (!normalizePhone(v.phone)) return { error: 'Enter a valid phone number.' }
  if (!z.email().safeParse(v.email).success) return { error: 'Enter a valid email address.' }
  if (!v.address) return { error: 'Enter the address.' }
  for (const [k, name, host] of socials) {
    if (!v[k]) continue
    const url = URL.parse(/^https?:\/\//i.test(v[k]) ? v[k] : 'https://' + v[k])
    if (!url || !(url.hostname === host || url.hostname.endsWith('.' + host)) || url.pathname === '/') return { error: `Enter the full ${name} address of your page, for example https://www.${host}/worksmith.` }
    url.protocol = 'https:'
    v[k] = url.href
  }
  return saveContent(f, 'contact', v)
}
export async function saveLegal(_: Result, f: FormData): Promise<Result> {
  const key = text(f, 'key'), doc = cleanDoc(parse(f, 'body'))
  if (!legalPages.some(([k]) => k === key)) return { error: 'Choose a page.' }
  if (!doc || !plainText(doc).trim()) return { error: 'The page cannot be empty.' }
  return saveContent(f, key, doc)
}
