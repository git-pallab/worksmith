import { notFound } from 'next/navigation'
import { PostArticle } from '@/components/post-article'
import { requireAdmin } from '@/lib/auth'
import { cleanDoc } from '@/lib/rich-text'
import { userClient } from '@/lib/supabase/server'

export default async function Preview({ params }: PageProps<'/staff/website/posts/[id]/preview'>) {
  await requireAdmin()
  const { data: p } = await (await userClient()).from('posts').select('title, cover, cover_alt, body, published_at').eq('id', (await params).id).maybeSingle()
  if (!p) notFound()
  return <><p className="mb-5 border-l-4 border-amber-500 bg-amber-50 p-3 text-sm">Preview of the saved version. Only Admin can see this page.</p><div className="bg-white pb-14"><PostArticle title={p.title} date={p.published_at} cover={p.cover} alt={p.cover_alt} body={cleanDoc(p.body) ?? { type: 'doc' }} /></div></>
}
