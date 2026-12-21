'use client'

import { Suspense, useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { AlertCircle, Loader2 } from 'lucide-react'

function ResetPasswordContent() {
  const searchParams = useSearchParams()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const [ready, setReady] = useState(false)
  const code = searchParams.get('code')

  useEffect(() => {
    async function prepare() {
      if (!code) { setReady(true); return }
      const supabase = createClient()
      const { error } = await supabase.auth.exchangeCodeForSession(code)
      if (error) {
        setError(error.message.toLowerCase().includes('expired') ? 'This recovery link has expired.' : 'Invalid or expired recovery link.')
      }
      setReady(true)
    }

    prepare()
  }, [code])

  async function requestReset(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLoading(true)
    setError('')
    setSuccess(false)
    const form = new FormData(event.currentTarget)
    try {
      const response = await fetch('/api/auth/recovery', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: String(form.get('email') || '') }),
      })
      const result = await response.json()
      if (!response.ok) setError(result.error?.message || 'Unable to process recovery.')
      else setSuccess(true)
    } catch {
      setError('Unable to process recovery.')
    } finally {
      setLoading(false)
    }
  }

  async function updatePassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLoading(true)
    setError('')
    const form = new FormData(event.currentTarget)
    const password = String(form.get('password') || '')
    if (password.length < 8) {
      setError('Password must be at least 8 characters.')
      setLoading(false)
      return
    }
    try {
      const supabase = createClient()
      const { error } = await supabase.auth.updateUser({ password })
      if (error) setError('Unable to update password. Request a new recovery link.')
      else setSuccess(true)
    } catch {
      setError('Unable to update password.')
    } finally {
      setLoading(false)
    }
  }

  if (!ready) {
    return <main className="min-h-screen flex items-center justify-center"><Loader2 className="h-7 w-7 animate-spin text-primary" /></main>
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-md space-y-6 rounded-xl border border-border bg-card p-6">
        <h1 className="text-3xl font-bold text-center">Reset Password</h1>
        {success ? (
          <div role="status" className="rounded-lg border border-primary p-4 text-sm">
            {code ? 'Your password has been updated.' : 'If an account exists, a recovery link has been sent.'}
          </div>
        ) : (
          <form onSubmit={code ? updatePassword : requestReset} className="space-y-4">
            {error && <div role="alert" className="flex gap-2 rounded-lg border border-destructive p-3 text-sm text-destructive"><AlertCircle className="h-4 w-4" />{error}</div>}
            {code ? (
              <>
                <label htmlFor="password" className="block text-sm font-medium">New password</label>
                <input id="password" name="password" type="password" required minLength={8} autoComplete="new-password" className="w-full rounded-lg border bg-background px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary" />
                <button type="submit" disabled={loading} className="flex w-full justify-center rounded-lg bg-primary px-4 py-2.5 font-medium text-primary-foreground disabled:opacity-50">
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Update Password'}
                </button>
              </>
            ) : (
              <>
                <label htmlFor="email" className="block text-sm font-medium">Email</label>
                <input id="email" name="email" type="email" required autoComplete="email" className="w-full rounded-lg border bg-background px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary" />
                <button type="submit" disabled={loading} className="flex w-full justify-center rounded-lg bg-primary px-4 py-2.5 font-medium text-primary-foreground disabled:opacity-50">
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Send Recovery Link'}
                </button>
              </>
            )}
          </form>
        )}
      </div>
    </main>
  )
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<main className="min-h-screen flex items-center justify-center"><Loader2 className="h-7 w-7 animate-spin text-primary" /></main>}>
      <ResetPasswordContent />
    </Suspense>
  )
}
