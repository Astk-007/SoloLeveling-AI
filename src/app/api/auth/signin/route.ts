import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { checkRateLimit, publicError } from '@/lib/auth-security'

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

    const supabase = await createClient()

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (error) {
      console.warn('Sign-in authentication rejected', { code: error.code })
      if (error.message.toLowerCase().includes('fetch failed') || error.status === 0) {
        return publicError(
          'AUTH_SERVICE_UNAVAILABLE',
          'Authentication service is unavailable. Confirm that the Supabase project URL is valid.',
          503,
          request
        )
      }
      return publicError('INVALID_CREDENTIALS', 'The email or password is incorrect.', 401, request)
    }

    return NextResponse.json({ success: true, data: { authenticated: true } })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return publicError('INVALID_INPUT', 'Invalid email or password.', 400, request)
    }
    console.error('Sign-in route failed', error)
    return publicError('INTERNAL_ERROR', 'Unable to sign in right now.', 500, request)
  }
}