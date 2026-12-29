import { Posts } from '@/components/sections'
import { PageHero } from '@/components/ui'
import { getPosts } from '@/lib/content'

export const revalidate = 600
export const metadata = { title: 'Blog', description: 'Workspace tips and practical ideas from Worksmith, a coworking space in Gachibowli, Hyderabad.', alternates: { canonical: '/blog/' } }

export default async function Blog() {
  return <><PageHero title="Our" accent="Blog" crumb="Blog" image="collaborate.webp" /><section className="mt-16 bg-mist py-16"><div className="shell"><Posts posts={await getPosts()} /></div></section></>
}
