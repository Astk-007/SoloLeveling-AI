import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { checkRateLimit, publicError } from '@/lib/auth-security'

const recoverySchema = z.object({
  email: z.string().email(),
})

export async function POST(request: NextRequest) {
  try {
    if (!checkRateLimit(request, 'recovery', 3)) {
      return publicError('RATE_LIMITED', 'Too many attempts. Please try again later.', 429, request)
    }
    const body = await request.json()
    const { email } = recoverySchema.parse(body)

    const supabase = await createClient()

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/auth/reset-password`,
    })

    if (error) {
      console.warn('Password recovery rejected', { code: error.code })
      if (error.message.toLowerCase().includes('fetch failed') || error.status === 0) {
        return publicError(
          'AUTH_SERVICE_UNAVAILABLE',
          'Authentication service is unavailable. Confirm that the Supabase project URL is valid.',
          503,
          request
        )
      }
      return publicError('RECOVERY_REJECTED', 'Unable to process password recovery.', 400, request)
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return publicError('INVALID_INPUT', 'Enter a valid email address.', 400, request)
    }
    console.error('Password recovery route failed', error)
    return publicError('INTERNAL_ERROR', 'Unable to process password recovery.', 500, request)
  }
}