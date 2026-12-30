'use client'

import Link from 'next/link'
import { useState } from 'react'
import { deletePost, savePost } from '@/app/staff/content-actions'
import { type Doc, slugify } from '@/lib/rich-text'
import { Editor } from './editor'
import { ActionForm } from './form'
import { btn, btnDanger, btnQuiet, Card, Field, input, textLink } from './kit'
import { PictureField } from './picture-field'

export type PostValue = { id: string; slug: string; title: string; excerpt: string; cover: string | null; cover_alt: string; body: Doc; published: boolean; at: string; updated_at: string }

export function PostForm({ post: p }: { post?: PostValue }) {
  const [title, setTitle] = useState(p?.title ?? ''), [slug, setSlug] = useState(p?.slug ?? ''), [excerpt, setExcerpt] = useState(p?.excerpt ?? '')
  // Until someone types an address or the post is saved, it follows the title.
  const [own, setOwn] = useState(!!p), address = own ? slug : slugify(title)
  return (
    <>
      <ActionForm action={savePost} guard className="grid items-start gap-5 xl:grid-cols-[1fr_20rem]">
        {p && <><input type="hidden" name="id" value={p.id} /><input type="hidden" name="updated_at" value={p.updated_at} /></>}
        <div className="grid min-w-0 gap-5"><Field label="Title"><input name="title" maxLength={200} value={title} onChange={e => setTitle(e.target.value)} className={`${input} text-xl font-semibold`} /></Field><Editor name="body" label="Text of the post" value={p?.body ?? { type: 'doc', content: [] }} /></div>
        <div className="grid gap-5">
          <Card title="Publish"><div className="grid gap-3">
            <Field label="Date and time (empty means now)"><input name="at" type="datetime-local" key={p?.at} defaultValue={p?.at ?? ''} className={input} /></Field><p className="text-sm text-body">A date in the future schedules the post. It then appears by itself, within about 10 minutes.</p>
            <button name="do" value="publish" className={btn}>{p?.published ? 'Save changes' : 'Publish'}</button>
            <button name="do" value="draft" data-confirm={p?.published ? 'Take this post off the website and keep it as a draft?' : undefined} className={btnQuiet}>{p?.published ? 'Take off the website' : 'Save draft'}</button>
            {p && <Link href={`/staff/website/posts/${p.id}/preview/`} target="_blank" className={`${textLink} py-2 text-center text-[0.95rem]`}>Preview the saved version</Link>}</div></Card>
          <Card title="Cover picture"><PictureField value={p?.cover ?? null} alt={p?.cover_alt ?? ''} /></Card>
          <Card title="In Google and the blog list"><div className="grid gap-3">
            <Field label={`Short description (${excerpt.length} of about 155 letters)`}><textarea name="excerpt" rows={4} maxLength={300} value={excerpt} onChange={e => setExcerpt(e.target.value)} placeholder="Empty: taken from the first lines" className={input} /></Field>
            <Field label="Address: worksmith.in/"><input name="slug" maxLength={120} value={address} onChange={e => { setOwn(true); setSlug(e.target.value) }} className={input} /></Field>{p?.published && <p className="text-sm text-body">If you change the address, the old one keeps working.</p>}</div></Card>
        </div>
      </ActionForm>
      {p && !p.published && <ActionForm action={deletePost} confirm={`Delete “${p.title}”? This cannot be undone.`} className="mt-5"><input type="hidden" name="id" value={p.id} /><button className={btnDanger}>Delete this draft</button></ActionForm>}
    </>
  )
}
