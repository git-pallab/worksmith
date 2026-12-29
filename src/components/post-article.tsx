import Image from 'next/image'
import { fmtDate } from '@/lib/format'
import type { Doc } from '@/lib/rich-text'
import { RichText } from './rich-text'

/** A post as visitors see it. The preview in the staff area uses the same component. */
export const PostArticle = ({ title, date, cover, alt, body, children }: { title: string; date: string | null; cover: string | null; alt: string; body: Doc; children?: React.ReactNode }) => (
  <article className="shell max-w-4xl pt-5">
    <h1 className="page-title">{title}</h1>
    {date && <p className="mt-4 text-body"><time dateTime={date}>{fmtDate(date)}</time></p>}
    {cover && <Image src={cover} alt={alt} width={900} height={600} preload sizes="(max-width: 900px) 100vw, 860px" className="my-7 aspect-3/2 w-full rounded-2xl object-cover" />}
    <RichText doc={body} />{children}
  </article>
)
