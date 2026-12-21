import { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'SYSTEM: ASCENSION',
  description: 'Adaptive fitness and personal development system',
}

export default function HomePage() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center bg-background px-4">
      <div className="max-w-2xl w-full text-center space-y-8">
        <div className="space-y-4">
          <h1 className="text-5xl font-bold tracking-tight text-foreground">
            SYSTEM: ASCENSION
          </h1>
          <p className="text-xl text-muted-foreground">
            Adaptive fitness and personal development inspired by Solo Leveling
          </p>
        </div>

        <div className="space-y-4">
          <Link
            href="/auth/signin"
            className="inline-flex items-center justify-center rounded-lg bg-primary px-6 py-3 text-lg font-medium text-primary-foreground hover:bg-primary/90 transition-colors w-full sm:w-auto"
          >
            Sign In
          </Link>
          <Link
            href="/auth/signup"
            className="inline-flex items-center justify-center rounded-lg border border-input bg-background px-6 py-3 text-lg font-medium text-foreground hover:bg-accent transition-colors w-full sm:w-auto"
          >
            Create Account
          </Link>
          <Link
            href="/demo"
            className="inline-flex items-center justify-center rounded-lg bg-secondary px-6 py-3 text-lg font-medium text-secondary-foreground hover:bg-secondary/80 transition-colors w-full sm:w-auto"
          >
            Try Demo
          </Link>
        </div>

        <div className="border-t border-border pt-8 space-y-6">
          <h2 className="text-lg font-semibold text-foreground">Core Principles</h2>
          <div className="grid gap-4 sm:grid-cols-3 text-left">
            <div className="rounded-lg border border-border p-4">
              <h3 className="font-medium text-foreground mb-1">Truthful</h3>
              <p className="text-sm text-muted-foreground">
                Never invent progress or equate game stats with medical measurements
              </p>
            </div>
            <div className="rounded-lg border border-border p-4">
              <h3 className="font-medium text-foreground mb-1">Personalized</h3>
              <p className="text-sm text-muted-foreground">
                Materially different needs produce materially different plans
              </p>
            </div>
            <div className="rounded-lg border border-border p-4">
              <h3 className="font-medium text-foreground mb-1">Safe First</h3>
              <p className="text-sm text-muted-foreground">
                Constraints: safety → recovery → capability → time → goals → preference
              </p>
            </div>
          </div>
        </div>

        <div className="border-t border-border pt-8 space-y-2 text-sm text-muted-foreground">
          <p>Version 1: General wellness for adults (18+)</p>
          <p>No native apps, wearables, or social features in this version</p>
        </div>
      </div>
    </main>
  )
}