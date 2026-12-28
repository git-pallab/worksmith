'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

export function Countdown({ until }: { until: string }) {
  const router = useRouter()
  const [left, setLeft] = useState<number | null>(null)
  useEffect(() => {
    const tick = () => { const s = Math.max(0, Math.round((Date.parse(until) - Date.now()) / 1000)); setLeft(s); if (!s) { clearInterval(id); router.refresh() } }
    const id = setInterval(tick, 1000)
    tick()
    return () => clearInterval(id)
  }, [until, router])
  return <strong className="tabular-nums">{left === null ? '…' : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`}</strong>
}
