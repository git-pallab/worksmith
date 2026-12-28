import { Posts } from '@/components/sections'
import { PageHero } from '@/components/ui'
import posts from '@/content/posts.json'

export const metadata = { title: 'Blog', alternates: { canonical: '/blog/' } }

export default function Blog() {
  return <><PageHero title="Our" accent="Blog" crumb="Blog" image="collaborate.webp" /><section className="mt-16 bg-mist py-16"><div className="shell"><Posts posts={posts} /></div></section></>
}
