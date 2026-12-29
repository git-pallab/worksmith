import { Posts } from '@/components/sections'
import { PageHead } from '@/components/ui'
import { getPosts } from '@/lib/content'

export const revalidate = 600
export const metadata = { title: 'Blog', description: 'Workspace tips and practical ideas from Worksmith, a coworking space in Gachibowli, Hyderabad.', alternates: { canonical: '/blog/' } }

export default async function Blog() {
  return <div className="shell pb-16 lg:pb-20"><PageHead crumbs={[['Blog']]} title="Ideas from the Worksmith Desk" text="Practical ideas, workspace tips and insights to help you work better." /><div className="mt-7"><Posts posts={await getPosts()} full /></div></div>
}
