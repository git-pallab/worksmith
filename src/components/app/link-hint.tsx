'use client'
import { useLinkStatus } from 'next/link'

/** A thin moving line under a link that was pressed, until its page is there. The link needs `relative`. */
export function LinkHint() {
  const { pending } = useLinkStatus()
  return <span aria-hidden="true" className={`pointer-events-none absolute inset-x-1.5 bottom-0.5 h-0.5 rounded-full bg-brand transition-opacity delay-100 ${pending ? 'opacity-100 motion-safe:animate-pulse' : 'opacity-0'}`} />
}
