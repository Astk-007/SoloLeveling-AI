import { NextResponse, type NextRequest } from 'next/server'
import { safeRedirect } from './lib/redirect'

const SESSION_COOKIE_NAME = 'ascension_session'

export async function middleware(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value

  // Protect /dashboard routes. Full session validation happens in server
  // components and API routes (Node runtime, where better-sqlite3 works).
  // Middleware runs in the edge runtime, which cannot load native modules.
  if (request.nextUrl.pathname.startsWith('/dashboard') && !token) {
    const signInUrl = new URL('/auth/signin', request.url)
    signInUrl.searchParams.set('redirect', safeRedirect(request.nextUrl.pathname))
    return NextResponse.redirect(signInUrl)
  }

  return NextResponse.next({
    request,
  })
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
