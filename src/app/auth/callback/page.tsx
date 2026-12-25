'use client'

import { useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import { safeRedirect } from '@/lib/redirect'

function AuthCallbackContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const errorParam = searchParams.get('error_description') || searchParams.get('error')
  const next = searchParams.get('next') || '/dashboard'

  useEffect(() => {
    if (errorParam) {
      router.replace('/auth/signin?error=Authentication could not be completed.')
      return
    }
    // In local auth mode, there is no OAuth callback flow.
    // If the user reached this page, they either have an active session or not.
    router.replace(safeRedirect(next))
    router.refresh()
  }, [next, errorParam, router])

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
