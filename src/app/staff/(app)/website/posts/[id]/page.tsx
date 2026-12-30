import Link from 'next/link'
import { notFound } from 'next/navigation'
import { btnQuiet, PageTitle, textLink } from '@/components/app/kit'
import { PostForm } from '@/components/app/post-form'
import { requireAdmin } from '@/lib/auth'
import { localInput } from '@/lib/format'
import { cleanDoc } from '@/lib/rich-text'
import { userClient } from '@/lib/supabase/server'

export default async function EditPost({ params }: PageProps<'/staff/website/posts/[id]'>) {
  await requireAdmin()
  const { data: p } = await (await userClient()).from('posts').select('id, slug, title, excerpt, cover, cover_alt, body, published, published_at, updated_at').eq('id', (await params).id).maybeSingle()
  if (!p) notFound()
  const live = p.published && new Date(p.published_at) <= new Date()
  return <><PageTitle path={[['Website', '/staff/website/']]} action={live && <Link href={`/${p.slug}/`} target="_blank" className={btnQuiet}>View on the website</Link>}>Edit post</PageTitle><PostForm key={p.id} post={{ ...p, body: cleanDoc(p.body) ?? { type: 'doc' }, at: localInput(p.published_at) }} /><p className="mt-5"><Link href="/staff/website/" className={textLink}>Back to all posts</Link></p></>
}
