import Image from 'next/image'
import Link from 'next/link'
import { Fragment } from 'react'
import { type Doc, type Node, safeHref, safeImage } from '@/lib/rich-text'

function Inline({ n }: { n: Node }) {
  if (n.type === 'hardBreak') return <br />
  let el: React.ReactNode = n.text
  for (const m of n.marks ?? []) {
    if (m.type === 'bold') el = <strong>{el}</strong>
    else if (m.type === 'italic') el = <em>{el}</em>
    else if (m.type === 'link') { const href = safeHref(m.attrs.href); if (href) el = href.startsWith('/') ? <Link href={href}>{el}</Link> : <a href={href} {...(/^http/i.test(href) && { target: '_blank', rel: 'noopener' })}>{el}</a> }
  }
  return el
}

const tags = { bulletList: 'ul', orderedList: 'ol', listItem: 'li', blockquote: 'blockquote', tableRow: 'tr' } as const
function Block({ n, tight }: { n: Node; tight?: boolean }) {
  const kids = (n.content ?? []).map((c, i) => c.type === 'text' || c.type === 'hardBreak' ? <Inline key={i} n={c} /> : <Block key={i} n={c} tight={n.content!.length === 1 && ['listItem', 'tableCell', 'tableHeader'].includes(n.type)} />)
  if (n.type === 'paragraph') return tight ? <>{kids}</> : kids.length ? <p>{kids}</p> : null
  if (n.type === 'heading') { const H = `h${n.attrs?.level ?? 2}` as 'h2' | 'h3' | 'h4'; return kids.length ? <H>{kids}</H> : null }
  if (n.type === 'horizontalRule') return <hr />
  if (n.type === 'image') { const src = safeImage(n.attrs?.src); return src && n.attrs?.width && n.attrs.height ? <Image src={src} alt={n.attrs.alt ?? ''} width={n.attrs.width} height={n.attrs.height} sizes="(max-width: 900px) 100vw, 860px" className="my-6 h-auto w-full rounded-xl" /> : null }
  if (n.type === 'table') return <div className="my-6 overflow-x-auto"><table><tbody>{kids}</tbody></table></div>
  if (n.type === 'tableHeader') return <th>{kids}</th>
  if (n.type === 'tableCell') return <td>{kids}</td>
  const Tag = tags[n.type as keyof typeof tags]
  return Tag ? <Tag>{kids}</Tag> : <Fragment>{kids}</Fragment>
}

export const RichText = ({ doc }: { doc: Doc }) => <div className="prose">{(doc.content ?? []).map((n, i) => <Block key={i} n={n} />)}</div>
