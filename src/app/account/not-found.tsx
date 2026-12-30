import Link from 'next/link'
import { btn } from '@/components/app/kit'

export default function NotFound() {
  return <div className="mx-auto max-w-lg py-16 text-center"><h1 className="text-2xl font-bold">Page not found</h1><p className="my-4 text-body">This page does not exist, or you do not have access to it.</p><Link href="/account/" className={btn}>Go to my account</Link></div>
}
