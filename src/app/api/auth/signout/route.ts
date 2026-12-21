import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import { publicError } from '@/lib/auth-security'
import type { NextRequest } from 'next/server'

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { error } = await supabase.auth.signOut()
    if (error) {
      console.warn('Sign-out failed', { code: error.code })
      return publicError('SIGNOUT_FAILED', 'Unable to sign out right now.', 500, request)
    }
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Sign-out route failed', error)
    return publicError('SIGNOUT_FAILED', 'Unable to sign out right now.', 500, request)
  }
}