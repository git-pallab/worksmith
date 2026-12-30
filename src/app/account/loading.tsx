'use client'
import { usePathname } from 'next/navigation'
import { AccountBones, Loading } from '@/components/app/skeleton'

export default function AccountLoading() {
  return <Loading><AccountBones path={usePathname()} /></Loading>
}
