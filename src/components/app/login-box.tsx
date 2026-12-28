'use client'

import { useRouter } from 'next/navigation'
import { EmailCode } from './email-code'

export function LoginBox({ next }: { next: string }) {
  const router = useRouter()
  return <EmailCode onDone={() => { router.replace(next); router.refresh() }} />
}
