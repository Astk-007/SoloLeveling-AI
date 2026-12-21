import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { checkRateLimit, publicError } from '@/lib/auth-security'

const signUpSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  hunterName: z.string().min(1, 'Hunter name is required').max(50),
  age: z.number().int().min(18, 'Must be 18 or older').max(120, 'Enter a valid age'),
})

export async function POST(request: NextRequest) {
  try {
    if (!checkRateLimit(request, 'signup', 3)) {
      return publicError('RATE_LIMITED', 'Too many attempts. Please try again later.', 429, request)
    }
    const body = await request.json()
    const { email, password, hunterName, age } = signUpSchema.parse(body)

    const supabase = await createClient()

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          hunter_name: hunterName,
          age,
        },
        emailRedirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/auth/callback`,
      },
    })

    if (error) {
      console.warn('Signup rejected', {
        code: error.code,
        status: error.status,
        message: error.message,
      })
      const message = error.message.toLowerCase()
      if (message.includes('already') || message.includes('registered')) {
        return publicError('EMAIL_ALREADY_REGISTERED', 'An account with this email already exists.', 400, request)
      }
      if (message.includes('password')) {
        return publicError('WEAK_PASSWORD', 'Use a stronger password with at least 8 characters.', 400, request)
      }
      if (message.includes('rate limit') || message.includes('after') && message.includes('seconds')) {
        return publicError('RATE_LIMITED', 'Too many signup attempts. Please wait and try again.', 429, request)
      }
      if (message.includes('signups not allowed') || message.includes('signup is disabled')) {
        return publicError('SIGNUP_DISABLED', 'Account creation is disabled for this project.', 403, request)
      }
      if (message.includes('redirect') || message.includes('url')) {
        return publicError('AUTH_CONFIGURATION', 'Account confirmation URL is not configured correctly.', 400, request)
      }
      if (message.includes('fetch failed') || error.status === 0) {
        return publicError(
          'AUTH_SERVICE_UNAVAILABLE',
          'Authentication service is unavailable. Confirm that the Supabase project URL is valid.',
          503,
          request
        )
      }
      return publicError('SIGNUP_REJECTED', 'Unable to create account with those details.', 400, request)
    }

    if (data.user && !data.session) {
      return NextResponse.json({ success: true, data: { confirmationRequired: true } })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return publicError('INVALID_INPUT', error.issues[0].message, 400, request)
    }

    console.error('Signup route failed', error)
    return publicError('INTERNAL_ERROR', 'Unable to create account right now.', 500, request)
  }
}