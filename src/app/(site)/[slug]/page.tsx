import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'
import { JsonLd } from '@/components/json-ld'
import { PostArticle } from '@/components/post-article'
import { Button, Crumbs } from '@/components/ui'
import { findPost, getPosts } from '@/lib/content'
import { siteUrl } from '@/lib/site'

// Blog posts keep their WordPress addresses at the top level. Edits show at once; this catches scheduled posts.
export const revalidate = 600
export const generateStaticParams = async () => (await getPosts()).map(({ slug }) => ({ slug }))

export async function generateMetadata({ params }: PageProps<'/[slug]'>): Promise<Metadata> {
  const { post } = await findPost((await params).slug)
  return post ? { title: post.title, description: post.excerpt, alternates: { canonical: `/${post.slug}/` }, openGraph: { type: 'article', url: `/${post.slug}/`, siteName: 'Worksmith', locale: 'en_IN', title: post.title, description: post.excerpt, images: [post.cover], publishedTime: post.published_at, modifiedTime: post.updated_at } } : {}
}

export default async function Post({ params }: PageProps<'/[slug]'>) {
  const { post, movedTo } = await findPost((await params).slug)
  if (movedTo) permanentRedirect(`/${movedTo}/`)
  if (!post) notFound()
  const org = { '@type': 'Organization', name: 'Worksmith', url: siteUrl }
  return (
    <>
      <JsonLd data={{ '@type': 'BlogPosting', headline: post.title, description: post.excerpt, image: new URL(post.cover, siteUrl).href, datePublished: post.published_at, dateModified: post.updated_at, author: org, publisher: org, mainEntityOfPage: `${siteUrl}/${post.slug}/` }} />
      <div className="shell max-w-4xl pt-5"><Crumbs items={[['Blog', '/blog/'], [post.title]]} /></div>
      <PostArticle title={post.title} date={post.published_at} cover={post.cover} alt={post.cover_alt} body={post.body}><Button href="/book-a-tour/" className="mt-6">Book a Tour</Button></PostArticle>
      <div className="h-16 lg:h-20" />
    </>
  )
}
