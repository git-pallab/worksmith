import { cookies } from 'next/headers'
import { safeNext } from '@/lib/auth'
import { gateCookie, gateToken, samePasscode } from '@/lib/demo-gate'

// A plain form post, so the browser loads the next page in full with its own address.
const send = (to: string) => new Response(null, { status: 303, headers: { Location: to } })

export async function POST(request: Request) {
  const f = await request.formData().catch(() => new FormData()), next = safeNext(f.get('next'), '/'), passcode = process.env.DEMO_PASSCODE
  if (!passcode) return send(next)
  if (!samePasscode(String(f.get('passcode') ?? '').slice(0, 100), passcode)) {
    await new Promise(r => setTimeout(r, 800)) // slows down guessing
    return send(`/demo/?wrong=1&next=${encodeURIComponent(next)}`)
  }
  ;(await cookies()).set(gateCookie, gateToken(passcode), { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 30 })
  return send(next)
}
