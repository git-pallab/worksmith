import Link from 'next/link'
import { Badge, btn, Empty, PageTitle } from '@/components/app/kit'
import { WebsiteTabs } from '@/components/app/website-tabs'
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
      <PageTitle action={<Link href="/staff/website/posts/new/" className={btn}>New post</Link>}>Website</PageTitle><WebsiteTabs current="posts" />
      {data.length ? <ul className="space-y-2">{data.map(p => { const state = !p.published ? 'draft' : new Date(p.published_at) > now ? 'scheduled' : 'on_the_website'; return (
        <li key={p.id} className="flex flex-wrap items-center gap-x-5 gap-y-2 border border-black/10 bg-white p-4"><Link href={`/staff/website/posts/${p.id}/`} className="min-w-52 flex-1 hover:text-brand"><span className="block font-semibold">{p.title}</span><span className="text-sm text-body">{state === 'draft' ? `Last saved ${fmtBoth(p.updated_at)}` : fmtBoth(p.published_at)}</span></Link><Badge value={state} />{state === 'on_the_website' && <Link href={`/${p.slug}/`} target="_blank" className="py-2 text-sm font-semibold text-brand underline">View</Link>}</li>) })}</ul> : <Empty>No posts yet.</Empty>}
    </>
  )
}
