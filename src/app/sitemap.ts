import type { MetadataRoute } from 'next'
import { getPosts } from '@/lib/content'
import { siteUrl } from '@/lib/site'

export const revalidate = 600

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages = ['', 'about-us', 'facilities', 'pricing', 'booking-space', 'book-a-tour', 'get-quote', 'contact-us', 'blog', 'privacy-policy', 'terms-conditions']
  return [...pages.map(p => ({ url: `${siteUrl}/${p}${p && '/'}` })), ...(await getPosts()).map(p => ({ url: `${siteUrl}/${p.slug}/`, lastModified: p.updated_at }))]
}
