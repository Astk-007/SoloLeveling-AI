'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AlertCircle, Loader2, Lock, Mail, User } from 'lucide-react'

export default function SignUpPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [confirmation, setConfirmation] = useState(false)

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLoading(true)
    setError('')
    const form = new FormData(event.currentTarget)
    const payload = {
      hunterName: String(form.get('hunterName') || ''),
      age: Number(form.get('age')),
      email: String(form.get('email') || ''),
      password: String(form.get('password') || ''),
    }
    try {
      const response = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const result = await response.json()
      if (!response.ok) {
        setError(result.error?.message || 'Unable to create account.')
        return
      }
      if (result.data?.confirmationRequired) setConfirmation(true)
      else router.push('/dashboard')
    } catch {
      setError('Unable to create account right now.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md space-y-6 rounded-xl border border-border bg-card p-6">
        <div className="space-y-2 text-center">
          <Link href="/" className="text-xl font-bold">SYSTEM: ASCENSION</Link>
          <h1 className="text-3xl font-bold">Create Account</h1>
        </div>
        {confirmation ? (
          <div role="status" className="rounded-lg border border-primary p-4 text-sm">
            Check your email to confirm your account before signing in.
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            {error && <div role="alert" className="flex gap-2 rounded-lg border border-destructive p-3 text-sm text-destructive"><AlertCircle className="h-4 w-4" />{error}</div>}
            <label className="block text-sm font-medium" htmlFor="hunterName">Hunter name</label>
            <div className="relative"><User className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><input id="hunterName" name="hunterName" required maxLength={50} autoComplete="nickname" className="w-full rounded-lg border bg-background py-2.5 pl-10 pr-3 focus:outline-none focus:ring-2 focus:ring-primary" /></div>
            <label className="block text-sm font-medium" htmlFor="age">Age</label>
            <input id="age" name="age" type="number" min={18} max={120} required className="w-full rounded-lg border bg-background px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary" />
            <label className="block text-sm font-medium" htmlFor="email">Email</label>
            <div className="relative"><Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><input id="email" name="email" type="email" required autoComplete="email" className="w-full rounded-lg border bg-background py-2.5 pl-10 pr-3 focus:outline-none focus:ring-2 focus:ring-primary" /></div>
            <label className="block text-sm font-medium" htmlFor="password">Password</label>
            <div className="relative"><Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><input id="password" name="password" type="password" required minLength={8} autoComplete="new-password" className="w-full rounded-lg border bg-background py-2.5 pl-10 pr-3 focus:outline-none focus:ring-2 focus:ring-primary" /></div>
            <button type="submit" disabled={loading} className="flex w-full items-center justify-center rounded-lg bg-primary px-4 py-2.5 font-medium text-primary-foreground disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2">
              {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Creating account...</> : 'Create Account'}
            </button>
          </form>
        )}
        <p className="text-center text-sm text-muted-foreground">Already registered? <Link href="/auth/signin" className="text-primary hover:underline">Sign in</Link></p>
      </div>
    </main>
  )
}
