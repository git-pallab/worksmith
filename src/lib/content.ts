import 'server-only'
import { cache } from 'react'
import { z } from 'zod'
import { cleanDoc, type Doc } from './rich-text'
import { site } from './site'
import { publicClient } from './supabase/server'

export const socials = [['instagram', 'Instagram', 'instagram.com'], ['facebook', 'Facebook', 'facebook.com'], ['linkedin', 'LinkedIn', 'linkedin.com'], ['youtube', 'YouTube', 'youtube.com'], ['x', 'X', 'x.com']] as const

export const contactSchema = z.object({ phone: z.string(), email: z.string(), address: z.string(), instagram: z.string(), facebook: z.string(), linkedin: z.string(), youtube: z.string(), x: z.string() })
export const faqsSchema = z.array(z.object({ q: z.string(), a: z.string() }))
export const plansSchema = z.record(z.string(), z.object({ name: z.string(), text: z.string(), items: z.array(z.string()) }))
export type Contact = z.infer<typeof contactSchema>
export type PlanText = z.infer<typeof plansSchema>[string]
export const legalPages = [['privacy-policy', 'Privacy Policy'], ['terms-conditions', 'Terms & Conditions']] as const
export type LegalKey = (typeof legalPages)[number][0]

const load = cache(async (key: string): Promise<unknown> => {
  const { data, error } = await publicClient().from('site_content').select('value').eq('key', key).single()
  if (error) throw new Error(`Could not load ${key}: ${error.message}`)
  return data.value
})
export const getFaqs = async () => faqsSchema.parse(await load('faqs'))
export const getPlanTexts = async () => plansSchema.parse(await load('plans'))
export async function getLegal(key: LegalKey): Promise<Doc> {
  const doc = cleanDoc(await load(key))
  if (!doc) throw new Error(`The text of ${key} cannot be read.`)
  return doc
}
/** Contact details appear on every page, so a failed read falls back to the ones in the code instead of breaking the page. */
export async function getContact(): Promise<Contact & { phoneHref: string }> {
  let c: Contact
  try { c = contactSchema.parse(await load('contact')) } catch (e) {
    console.error((e as Error).message)
    c = { phone: site.phone, email: site.email, address: site.address, instagram: '', facebook: '', linkedin: '', youtube: '', x: '' }
  }
  return { ...c, phoneHref: 'tel:' + c.phone.replace(/[^\d+]/g, '') }
}

export type PostCard = { slug: string; title: string; excerpt: string; cover: string; cover_alt: string; published_at: string }
export type Post = PostCard & { body: Doc; updated_at: string }
const card = 'slug, title, excerpt, cover, cover_alt, published_at'

/** Published posts, newest first. Drafts and scheduled posts are kept back by the database. */
export async function getPosts(limit = 500): Promise<(PostCard & { updated_at: string })[]> {
  const { data, error } = await publicClient().from('posts').select(card + ', updated_at').order('published_at', { ascending: false }).limit(limit)
  if (error) throw new Error('Could not load posts: ' + error.message)
  return data as unknown as (PostCard & { updated_at: string })[]
}
export const isSlug = (s: string) => s.length <= 120 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(s)

/** The post at an address, or the address it has moved to. */
export const findPost = cache(async (slug: string): Promise<{ post?: Post; movedTo?: string }> => {
  if (!isSlug(slug)) return {}
  const db = publicClient(), { data, error } = await db.from('posts').select(card + ', body, updated_at').eq('slug', slug).maybeSingle()
  if (error) throw new Error('Could not load the post: ' + error.message)
  if (data) { const p = data as unknown as Post; return { post: { ...p, body: cleanDoc(p.body) ?? { type: 'doc' } } } }
  const old = await db.from('post_redirects').select('posts(slug)').eq('slug', slug).maybeSingle()
  if (old.error) throw new Error('Could not check old addresses: ' + old.error.message)
  return { movedTo: (old.data?.posts as unknown as { slug: string } | null)?.slug }
})
