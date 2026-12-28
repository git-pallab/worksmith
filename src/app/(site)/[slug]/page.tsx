import type { Metadata } from 'next'
import Image from 'next/image'
import { notFound } from 'next/navigation'
import { Button, PageHero } from '@/components/ui'
import posts from '@/content/posts.json'

// Blog posts keep their WordPress addresses at the top level.
export const dynamicParams = false
export const generateStaticParams = () => posts.map(({ slug }) => ({ slug }))
const find = async (params: Promise<{ slug: string }>) => { const { slug } = await params; return posts.find(p => p.slug === slug) }

export async function generateMetadata({ params }: PageProps<'/[slug]'>): Promise<Metadata> {
  const post = await find(params)
  return post ? { title: post.title, description: post.excerpt, alternates: { canonical: `/${post.slug}/` }, openGraph: { type: 'article', images: [post.image] } } : {}
}

export default async function Post({ params }: PageProps<'/[slug]'>) {
  const post = await find(params)
  if (!post) notFound()
  return (
    <>
      <PageHero title="Worksmith" accent="Blog" crumb="Blog" image="collaborate.webp" as="p" />
      <article className="shell max-w-4xl pt-14">
        <h1 className="text-3xl lg:text-5xl">{post.title}</h1>
        <Image src={post.image} alt="" width={900} height={600} preload sizes="(max-width: 900px) 100vw, 860px" className="my-8 aspect-3/2 w-full object-cover" />
        <div className="prose" dangerouslySetInnerHTML={{ __html: post.html }} />
        <Button href="/book-a-tour/" className="mt-8">Book a Tour</Button>
      </article>
    </>
  )
}
