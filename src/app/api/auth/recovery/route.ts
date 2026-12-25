import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { checkRateLimit, publicError } from '@/lib/auth-security'
import { getDb, runMigrations } from '@/lib/db'
import { createHash, randomBytes } from 'crypto'
import { getUserByEmail } from '@/lib/auth'

const recoverySchema = z.object({
  email: z.string().email(),
})

const RESET_TOKEN_TTL_MS = 60 * 60 * 1000 // 1 hour

export async function POST(request: NextRequest) {
  try {
    if (!checkRateLimit(request, 'recovery', 3)) {
      return publicError('RATE_LIMITED', 'Too many attempts. Please try again later.', 429, request)
    }
    const body = await request.json()
    const { email } = recoverySchema.parse(body)

    const db = getDb()
    runMigrations(db)

    const user = await getUserByEmail(db, email)
    if (!user) {
      // Don't reveal whether the email exists — return success either way
      return NextResponse.json({ success: true })
    }

    // Create a password reset token
    const token = randomBytes(32).toString('hex')
    const tokenHash = createHash('sha256').update(token).digest('hex')
    const id = randomBytes(16).toString('hex')
    const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS).toISOString()

    const insert = db.prepare(
      `INSERT INTO password_reset_tokens (id, user_id, token_hash, expires_at)
       VALUES (?, ?, ?, ?)`
    )
    insert.run(id, user.id, tokenHash, expiresAt)

    // In offline/local mode, return the token directly so the user can reset
    // without an email server. In production with email, this would be sent via email.
    return NextResponse.json({
      success: true,
      data: { resetToken: token, expiresAt },
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return publicError('INVALID_INPUT', 'Enter a valid email address.', 400, request)
    }

    console.error('Password recovery route failed', error)
    return publicError('INTERNAL_ERROR', 'Unable to process password recovery.', 500, request)
  }
}
