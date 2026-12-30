import { notFound } from 'next/navigation'
import { Note } from '@/components/app/kit'
import { PostArticle } from '@/components/post-article'
import { requireAdmin } from '@/lib/auth'
import { cleanDoc } from '@/lib/rich-text'
import { userClient } from '@/lib/supabase/server'

export default async function Preview({ params }: PageProps<'/staff/website/posts/[id]/preview'>) {
  await requireAdmin()
  const { data: p } = await (await userClient()).from('posts').select('title, cover, cover_alt, body, published_at').eq('id', (await params).id).maybeSingle()
  if (!p) notFound()
  return <><Note icon="eye" className="mb-5">Preview of the saved version. Only Admin can see this page.</Note><div className="overflow-hidden rounded-xl border border-line bg-white pb-14"><PostArticle title={p.title} date={p.published_at} cover={p.cover} alt={p.cover_alt} body={cleanDoc(p.body) ?? { type: 'doc' }} /></div></>
}
