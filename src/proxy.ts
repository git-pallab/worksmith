import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { gateCookie, samePass } from './lib/demo-gate'

// Pages that need a fresh login session.
const signedIn = /^\/(account|staff|checkout|booking-space|login)(\/|$)/

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl, { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, DEMO_MODE, DEMO_PASSCODE, VERCEL } = process.env
  const visiting = request.method === 'GET'
  const send = (to: string) => { const url = request.nextUrl.clone(); url.pathname = to; url.search = `?next=${encodeURIComponent(pathname + search)}`; return NextResponse.redirect(url) }

  // The demo shows login codes on screen, so online it must never be open to everyone.
  if (DEMO_MODE === 'true' && VERCEL && !DEMO_PASSCODE) return new NextResponse('The demo needs a passcode. Set DEMO_PASSCODE.', { status: 503 })
  const passcodePage = visiting ? /^\/demo\/?$/.test(pathname) : /^\/demo\/open\/?$/.test(pathname) && request.method === 'POST' && !request.headers.has('next-action')
  if (DEMO_PASSCODE && !passcodePage && !samePass(request.cookies.get(gateCookie)?.value, DEMO_PASSCODE)) return visiting ? send('/demo/') : new NextResponse('Passcode needed.', { status: 401 })

  // Keeps the login session fresh. Access checks happen in the pages, actions and database.
  let response = NextResponse.next({ request })
  if (!signedIn.test(pathname) || !SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) return response
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list, headers) => {
        for (const { name, value } of list) request.cookies.set(name, value)
        response = NextResponse.next({ request })
        for (const { name, value, options } of list) response.cookies.set(name, value, options)
        for (const [k, v] of Object.entries(headers ?? {})) response.headers.set(k, v)
      },
    },
  })
  const { data } = await supabase.auth.getClaims()
  // Staff who scan a QR code while signed out come back to that page after signing in.
  if (!data && visiting && pathname.startsWith('/staff') && !pathname.startsWith('/staff/login')) return send('/staff/login/')
  return response
}

// Everything except the site's own files and photos.
export const config = { matcher: ['/((?!_next/static/|_next/image|images/|icons/|logo\\.svg$|logo-wide\\.svg$|icon\\.png$|apple-icon\\.png$|robots\\.txt$).*)'] }
