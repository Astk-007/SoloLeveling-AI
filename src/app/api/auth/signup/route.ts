import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { checkRateLimit, publicError } from '@/lib/auth-security'
import { getDb, runMigrations } from '@/lib/db'
import { createUser, ensureHunterProfile, createSession } from '@/lib/auth'

const SESSION_COOKIE_NAME = 'ascension_session'

const signUpSchema = z.object({
  email: z.string().email(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password is too long'),
  hunterName: z.string().min(1, 'Hunter name is required').max(50),
  age: z.number().int().min(18, 'Must be 18 or older').max(120, 'Enter a valid age'),
})

export async function POST(request: NextRequest) {
  try {
    if (!checkRateLimit(request, 'signup', 3)) {
      return publicError('RATE_LIMITED', 'Too many attempts. Please try again later.', 429, request)
    }
    const body = await request.json()
    const { email, password, hunterName } = signUpSchema.parse(body)

    const db = getDb()
    runMigrations(db)

    const { userId } = await createUser(db, {
      email,
      password,
      hunterName,
    })

    // Ensure a hunter_profiles row exists for the new user
    ensureHunterProfile(db, userId, hunterName)

    // Auto-sign in the new user by creating a session
    const { token } = createSession(db, userId)

    const response = NextResponse.json({ success: true, data: { userId } })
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
      return publicError('INVALID_INPUT', error.issues[0].message, 400, request)
    }

    if (error instanceof Error && (error as { code?: string }).code === 'EMAIL_ALREADY_REGISTERED') {
      return publicError('EMAIL_ALREADY_REGISTERED', 'An account with this email already exists.', 400, request)
    }

    console.error('Signup route failed', error)
    return publicError('INTERNAL_ERROR', 'Unable to create account right now.', 500, request)
  }
}
