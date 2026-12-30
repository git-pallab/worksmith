'use client'
import { usePathname } from 'next/navigation'
import { Loading, StaffBones } from '@/components/app/skeleton'

// One file for all staff pages: the address says which shapes to show.
export default function StaffLoading() {
  return <Loading><StaffBones path={usePathname()} /></Loading>
}
