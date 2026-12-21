'use client'

import { useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Loader2 } from 'lucide-react'
import { safeRedirect } from '@/lib/redirect'

function AuthCallbackContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const code = searchParams.get('code')
  const next = searchParams.get('next') || '/dashboard'
  const errorParam = searchParams.get('error_description') || searchParams.get('error')

  useEffect(() => {
    async function handleCallback() {
      const supabase = createClient()
      if (errorParam) {
        router.replace('/auth/signin?error=Authentication%20could%20not%20be%20completed.')
        return
      }
      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code)
        if (error) {
          const message = error.message.toLowerCase().includes('expired')
            ? 'This authentication link has expired.'
            : 'Invalid or expired authentication link.'
          router.replace(`/auth/signin?error=${encodeURIComponent(message)}`)
          return
        }
      }
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
        router.replace('/auth/signin?error=Authentication%20could%20not%20be%20confirmed.')
        return
      }
      router.push(safeRedirect(next))
      router.refresh()
    }

    handleCallback()
  }, [code, next, errorParam, router])

  return (
    <div className="min-h-screen flex items-center justify-center">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  )
}

export default function AuthCallbackPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>}>
      <AuthCallbackContent />
    </Suspense>
  )
}