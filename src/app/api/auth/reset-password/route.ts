import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { publicError } from '@/lib/auth-security'
import { getDb, runMigrations } from '@/lib/db'
import { hashPassword } from '@/lib/auth'
import { createHash } from 'crypto'

const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Reset token is required'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password is too long'),
})

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { token, password } = resetPasswordSchema.parse(body)

    const db = getDb()
    runMigrations(db)

    const tokenHash = createHash('sha256').update(token).digest('hex')

    const resetToken = db
      .prepare(
        `SELECT prt.id, prt.user_id, prt.expires_at, prt.used_at
         FROM password_reset_tokens prt
         WHERE prt.token_hash = ?`
      )
      .get(tokenHash) as {
      id: string
      user_id: string
      expires_at: string
      used_at: string | null
    } | undefined

    if (!resetToken) {
      return publicError('INVALID_TOKEN', 'Invalid or expired reset token.', 400, request)
    }

    if (resetToken.used_at) {
      return publicError('TOKEN_USED', 'This reset token has already been used.', 400, request)
    }

    if (new Date(resetToken.expires_at) < new Date()) {
      return publicError('TOKEN_EXPIRED', 'This reset token has expired.', 400, request)
    }

    const passwordHash = await hashPassword(password)

    const tx = db.transaction(() => {
      db.prepare('UPDATE users SET password_hash = ?, updated_at = datetime(\'now\') WHERE id = ?').run(
        passwordHash,
        resetToken.user_id
      )
      db.prepare('UPDATE password_reset_tokens SET used_at = datetime(\'now\') WHERE id = ?').run(
        resetToken.id
      )
    })

    tx()

    return NextResponse.json({ success: true })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return publicError('INVALID_INPUT', error.issues[0].message, 400, request)
    }

    console.error('Reset password route failed', error)
    return publicError('INTERNAL_ERROR', 'Unable to reset password.', 500, request)
  }
}
