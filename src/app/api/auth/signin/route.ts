import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { checkRateLimit, publicError } from '@/lib/auth-security'
import { getDb, runMigrations } from '@/lib/db'
import { authenticateUser, createSession } from '@/lib/auth'

const SESSION_COOKIE_NAME = 'ascension_session'

const signInSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
})

export async function POST(request: NextRequest) {
  try {
    if (!checkRateLimit(request, 'signin', 5)) {
      return publicError('RATE_LIMITED', 'Too many attempts. Please try again later.', 429, request)
    }
    const body = await request.json()
    const { email, password } = signInSchema.parse(body)

    const db = getDb()
    runMigrations(db)

    const user = await authenticateUser(db, email, password)

    if (!user) {
      return publicError('INVALID_CREDENTIALS', 'The email or password is incorrect.', 401, request)
    }

    const { token } = createSession(db, user.id)

    const response = NextResponse.json({
      success: true,
      data: { authenticated: true, user },
    })
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      path: '/',
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 30 * 24 * 60 * 60, // 30 days
    })
    return response
  } catch (error) {
    if (error instanceof z.ZodError) {
      return publicError('INVALID_INPUT', 'Invalid email or password.', 400, request)
    }

    console.error('Sign-in route failed', error)
    return publicError('INTERNAL_ERROR', 'Unable to sign in right now.', 500, request)
  }
}
