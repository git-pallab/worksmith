import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

// Keeps the login session fresh. Access checks happen in the pages, actions and database.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request })
  const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } = process.env
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) return response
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
  const { pathname, search } = request.nextUrl
  if (!data && request.method === 'GET' && pathname.startsWith('/staff') && !pathname.startsWith('/staff/login')) {
    const url = request.nextUrl.clone()
    url.pathname = '/staff/login/'
    url.search = `?next=${encodeURIComponent(pathname + search)}`
    return NextResponse.redirect(url)
  }
  return response
}

export const config = { matcher: ['/account/:path*', '/staff/:path*', '/checkout/:path*', '/booking-space/:path*', '/login/:path*'] }
