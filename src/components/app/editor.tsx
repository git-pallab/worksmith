'use client'

import Image from '@tiptap/extension-image'
import { TableKit } from '@tiptap/extension-table'
import { type Editor as TextEditor, EditorContent, useEditor, useEditorState } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { useRef, useState } from 'react'
import { type Doc, safeHref, safeImage } from '@/lib/rich-text'
import { input } from './kit'
import { sendPicture } from './upload'

const extensions = [
  StarterKit.configure({ heading: { levels: [2, 3, 4] }, code: false, codeBlock: false, strike: false, underline: false, link: { openOnClick: false, defaultProtocol: 'https' } }),
  // Pictures pasted from other websites are left out: they could disappear or belong to someone else.
  Image.extend({ parseHTML: () => [{ tag: 'img[src]', getAttrs: el => (safeImage(el.getAttribute('src')) ? null : false) }] }),
  TableKit.configure({ table: { resizable: false } }),
]
const tool = 'inline-flex min-h-10 min-w-10 items-center justify-center px-2.5 text-sm font-semibold hover:bg-black/10 disabled:opacity-40 aria-pressed:bg-night aria-pressed:text-white'

/** Started only once the editor exists, so its state is known from the first moment. */
function Toolbar({ editor }: { editor: TextEditor }) {
  const [panel, setPanel] = useState<'link' | 'picture' | null>(null), [draft, setDraft] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState('')
  const on = useEditorState({ editor, selector: ({ editor: e }) => ({
    h2: e.isActive('heading', { level: 2 }), h3: e.isActive('heading', { level: 3 }), bold: e.isActive('bold'), italic: e.isActive('italic'), bullets: e.isActive('bulletList'), numbers: e.isActive('orderedList'), quote: e.isActive('blockquote'),
    link: e.isActive('link'), table: e.isActive('table'), undo: e.can().undo(), redo: e.can().redo(), empty: e.state.selection.empty,
  }) })
  const act = () => editor.chain().focus()
  // Placed after a selected picture, never instead of it.
  const after = () => act().setTextSelection(editor.state.selection.to)
  const button = (text: string, title: string, run: () => void, active?: boolean, disabled = false) => <button key={title} type="button" title={title} aria-label={title} aria-pressed={active} disabled={disabled} onClick={run} className={tool}>{text}</button>
  const open = (p: typeof panel, start = '') => { setPanel(panel === p ? null : p); setDraft(start); setError('') }

  function link() {
    const raw = draft.trim(), href = !raw || /^(?!https?:|mailto:|tel:)[a-z][a-z+-]*:/i.test(raw) ? null : safeHref(/^(https?:|mailto:|tel:|\/|#)/i.test(raw) ? raw : raw.includes('@') ? 'mailto:' + raw : 'https://' + raw)
    if (!raw) act().extendMarkRange('link').unsetLink().run()
    else if (!href) return setError('This is not a web address.')
    else if (on.empty && !on.link) act().insertContent({ type: 'text', text: raw, marks: [{ type: 'link', attrs: { href } }] }).run()
    else act().extendMarkRange('link').setLink({ href }).run()
    setPanel(null)
  }
  async function picture(file?: File) {
    if (!file) return
    setBusy(true); setError('')
    const r = await sendPicture(file)
    setBusy(false)
    if ('error' in r) return setError(r.error)
    // With a new line below, so that typing goes on after the picture.
    after().insertContent([{ type: 'image', attrs: { src: r.url, alt: draft.trim(), width: r.width, height: r.height } }, { type: 'paragraph' }]).run()
    setPanel(null)
  }
  return (
      <div className="sticky top-16 z-10 rounded-t-xl border-b border-line bg-white">
        <div role="toolbar" aria-label="Formatting" className="flex flex-wrap gap-0.5 p-1">
          {button('Heading', 'Heading', () => act().toggleHeading({ level: 2 }).run(), on.h2)}{button('Subheading', 'Subheading', () => act().toggleHeading({ level: 3 }).run(), on.h3)}
          {button('B', 'Bold', () => act().toggleBold().run(), on.bold)}{button('I', 'Italic', () => act().toggleItalic().run(), on.italic)}
          {button('• List', 'Bullet list', () => act().toggleBulletList().run(), on.bullets)}{button('1. List', 'Numbered list', () => act().toggleOrderedList().run(), on.numbers)}{button('Quote', 'Quote', () => act().toggleBlockquote().run(), on.quote)}
          {button('Link', 'Link', () => open('link', editor.getAttributes('link').href ?? ''), on.link)}{button('Picture', 'Picture', () => open('picture'))}{button('Table', 'Table', () => after().insertTable({ rows: 3, cols: 2, withHeaderRow: true }).run(), undefined, on.table)}
          {button('↶', 'Undo', () => act().undo().run(), undefined, !on.undo)}{button('↷', 'Redo', () => act().redo().run(), undefined, !on.redo)}
        </div>
        {on.table && <div role="toolbar" aria-label="Table" className="flex flex-wrap gap-0.5 border-t border-line p-1">{button('+ Row', 'Add a row', () => act().addRowAfter().run())}{button('+ Column', 'Add a column', () => act().addColumnAfter().run())}{button('− Row', 'Remove this row', () => act().deleteRow().run())}{button('− Column', 'Remove this column', () => act().deleteColumn().run())}{button('Remove table', 'Remove table', () => act().deleteTable().run())}</div>}
        {panel && <div className="flex flex-wrap items-center gap-2 border-t border-line bg-mist p-2">
          {/* No name: these fields belong to the toolbar, not to the form. */}
          <input autoFocus aria-label={panel === 'link' ? 'Web address' : 'What the picture shows'} placeholder={panel === 'link' ? 'https://… or /pricing/. Leave empty to remove the link.' : 'What the picture shows, for people who cannot see it'} value={draft} onChange={e => setDraft(e.target.value)} onKeyDown={e => { if (e.key === 'Escape') setPanel(null); if (e.key === 'Enter') { e.preventDefault(); if (panel === 'link') link() } }} className={`${input} min-w-52 flex-1`} />
          {panel === 'link' ? <button type="button" onClick={link} className="min-h-11 bg-night px-4 text-sm font-semibold text-white">Apply</button> : <label className="inline-flex min-h-11 cursor-pointer items-center bg-night px-4 text-sm font-semibold text-white">{busy ? 'Uploading…' : 'Choose picture'}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} className="sr-only" onChange={e => { void picture(e.target.files?.[0]); e.target.value = '' }} /></label>}
          {error && <p role="alert" className="w-full text-sm font-semibold text-brand-dark">{error}</p>}
        </div>}
      </div>
  )
}

/** A simple word processor. The text is sent with the form as `name`. */
export function Editor({ name, value, label }: { name: string; value: Doc; label: string }) {
  const [json, setJson] = useState(() => JSON.stringify(value)), hidden = useRef<HTMLInputElement>(null)
  const editor = useEditor({
    extensions, content: value.content?.length ? value : { type: 'doc', content: [{ type: 'paragraph' }] }, immediatelyRender: false,
    editorProps: { attributes: { class: 'prose min-h-80 max-w-none px-4 py-2 text-base outline-none', role: 'textbox', 'aria-multiline': 'true', 'aria-label': label } },
    onUpdate: ({ editor: e }) => { setJson(JSON.stringify(e.getJSON())); hidden.current?.dispatchEvent(new Event('input', { bubbles: true })) },
  })
  return (
    <div className="rounded-xl border border-black/20 bg-white focus-within:border-ink">
      <input ref={hidden} type="hidden" name={name} value={json} readOnly />
      {editor ? <><Toolbar editor={editor} /><EditorContent editor={editor} /></> : <p className="min-h-96 p-4 text-body">Opening the editor…</p>}
    </div>
  )
}
