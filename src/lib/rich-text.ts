// Text from the editor is stored as a tree and drawn by our own component, never as HTML.
// Everything below rebuilds that tree from a short list of allowed parts.
export type Mark = { type: 'bold' | 'italic' } | { type: 'link'; attrs: { href: string } }
export type Node = { type: string; text?: string; marks?: Mark[]; attrs?: { level?: number; src?: string; alt?: string; width?: number; height?: number }; content?: Node[] }
export type Doc = Node & { type: 'doc' }

const inline = ['text', 'hardBreak'], blocks = ['paragraph', 'heading', 'bulletList', 'orderedList', 'blockquote', 'horizontalRule', 'image', 'table']
const inside: Record<string, string[]> = {
  doc: blocks, paragraph: inline, heading: inline, bulletList: ['listItem'], orderedList: ['listItem'], listItem: blocks, blockquote: blocks,
  table: ['tableRow'], tableRow: ['tableHeader', 'tableCell'], tableHeader: blocks, tableCell: blocks, hardBreak: [], horizontalRule: [], image: [],
}
/** Only addresses that are safe to click. */
export const safeHref = (v: unknown) => (typeof v === 'string' && v.length <= 2000 && /^(https?:\/\/[^\s]+|mailto:[^\s]+|tel:[+\d\s()-]+|\/(?![/\\])[^\s]*|#[\w-]*)$/i.test(v) ? v : null)
/** Pictures that are part of the website or were uploaded in the editor. */
export const safeImage = (v: unknown) => (typeof v === 'string' && v.length <= 500 && (/^\/images\/[\w.-]+$/.test(v) || /^https:\/\/[\w.-]+\/storage\/v1\/object\/public\/content\/[\w/-]+\.(webp|jpg|png)$/.test(v)) ? v : null)
const size = (v: unknown) => (Number.isInteger(v) && (v as number) > 0 && (v as number) <= 6000 ? (v as number) : null)

function clean(raw: unknown, allowed: string[], depth: number): Node | null {
  if (!raw || typeof raw !== 'object' || depth > 12) return null
  const n = raw as Record<string, unknown>, type = String(n.type), attrs = (n.attrs ?? {}) as Record<string, unknown>
  if (!allowed.includes(type)) return null
  if (type === 'text') {
    if (typeof n.text !== 'string' || !n.text) return null
    const marks = (Array.isArray(n.marks) ? n.marks : []).flatMap((m): Mark[] => {
      if (m?.type === 'bold' || m?.type === 'italic') return [{ type: m.type }]
      const href = m?.type === 'link' && safeHref(m.attrs?.href)
      return href ? [{ type: 'link', attrs: { href } }] : []
    })
    return marks.length ? { type, text: n.text, marks } : { type, text: n.text }
  }
  if (type === 'image') {
    const src = safeImage(attrs.src), width = size(attrs.width), height = size(attrs.height)
    return src && width && height ? { type, attrs: { src, alt: String(attrs.alt ?? '').slice(0, 200), width, height } } : null
  }
  const content = (Array.isArray(n.content) ? n.content : []).map(c => clean(c, inside[type], depth + 1)).filter(c => c !== null)
  if (type === 'heading') return { type, attrs: { level: [2, 3, 4].includes(attrs.level as number) ? (attrs.level as number) : 2 }, content }
  // The editor cannot open a list or table with nothing in it.
  if (!content.length && ['bulletList', 'orderedList', 'table', 'tableRow'].includes(type)) return null
  if (!content.length && ['listItem', 'blockquote', 'tableHeader', 'tableCell'].includes(type)) return { type, content: [{ type: 'paragraph', content: [] }] }
  return ['hardBreak', 'horizontalRule'].includes(type) ? { type } : { type, content }
}
export const cleanDoc = (raw: unknown) => clean(raw, ['doc'], 0) as Doc | null

export const plainText = (n: Node): string => (n.type === 'text' ? n.text! : n.type === 'hardBreak' ? ' ' : (n.content ?? []).map(plainText).join(['paragraph', 'heading'].includes(n.type) ? '' : ' '))
/** The first sentence or two, for the blog list and search results. */
export function shorten(text: string, max = 155) {
  const t = text.replace(/\s+/g, ' ').trim()
  return t.length <= max ? t : t.slice(0, max - 1).replace(/\s+\S*$/, '').replace(/[,;:.]$/, '') + '…'
}
export const slugify = (title: string) => title.normalize('NFKD').replace(/[\u0300-\u036f’']/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').slice(0, 100).replace(/^-+|-+$/g, '')
