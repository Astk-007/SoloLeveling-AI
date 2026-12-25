import { NextResponse } from 'next/server'
import { publicError } from '@/lib/auth-security'
import type { NextRequest } from 'next/server'
import { getDb, runMigrations } from '@/lib/db'
import { destroySession } from '@/lib/auth'

const SESSION_COOKIE_NAME = 'ascension_session'

export async function POST(request: NextRequest) {
  try {
    const db = getDb()
    runMigrations(db)

    const token = request.cookies.get(SESSION_COOKIE_NAME)?.value
    if (token) {
      destroySession(db, token)
    }

    const response = NextResponse.json({ success: true })
    response.cookies.set(SESSION_COOKIE_NAME, '', {
      httpOnly: true,
      path: '/',
      maxAge: 0,
    })
    return response
  } catch (error) {
    console.error('Sign-out route failed', error)
    return publicError('SIGNOUT_FAILED', 'Unable to sign out right now.', 500, request)
  }
}
