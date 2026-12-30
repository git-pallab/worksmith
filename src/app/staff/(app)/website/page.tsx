import Link from 'next/link'
import { Badge, btn, Card, Empty, PageTitle, Table, textLink, Who } from '@/components/app/kit'
import { WebsiteTabs } from '@/components/app/website-tabs'
import { Icon } from '@/components/icon'
import { requireAdmin } from '@/lib/auth'
import { fmtBoth } from '@/lib/format'
import { userClient } from '@/lib/supabase/server'

export default async function Website() {
  await requireAdmin()
  const { data, error } = await (await userClient()).from('posts').select('id, slug, title, published, published_at, updated_at').order('published_at', { ascending: false, nullsFirst: true }).limit(500)
  if (error) throw new Error(error.message)
  const now = new Date()
  return (
    <>
      <PageTitle action={<Link href="/staff/website/posts/new/" className={btn}><Icon name="plus" className="size-4.5" />New post</Link>}>Website</PageTitle><WebsiteTabs current="posts" />
      {data.length ? <Card flush><Table label="Posts" cols={[['Title', 'max-md:w-full'], ['Date', 'whitespace-nowrap text-body max-md:text-sm'], ['Status', 'max-md:ml-auto'], ['', 'md:text-right']]} rows={data.map(p => { const state = !p.published ? 'draft' : new Date(p.published_at) > now ? 'scheduled' : 'on_the_website'; return { key: p.id, cells: [
        <Who key="t" photo={false} name={p.title} href={`/staff/website/posts/${p.id}/`} />, state === 'draft' ? `Last saved ${fmtBoth(p.updated_at)}` : fmtBoth(p.published_at), <Badge key="b" value={state} />, state === 'on_the_website' ? <Link key="v" href={`/${p.slug}/`} target="_blank" className={`${textLink} relative z-1 inline-block py-2`}>View<span className="sr-only"> {p.title}</span></Link> : ''] } })} /></Card> : <Empty>No posts yet.</Empty>}
    </>
  )
}
