import Link from 'next/link'

export default function DemoPage() {
  return (
    <main className="min-h-screen px-4 py-12">
      <div className="mx-auto max-w-3xl space-y-8">
        <div className="space-y-3 text-center">
          <p className="text-sm font-semibold text-primary">SYSTEM DEMONSTRATION</p>
          <h1 className="text-4xl font-bold">Preview the Ascension Loop</h1>
          <p className="text-muted-foreground">Explore a functional, local-only sample without authentication or account data.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            ['DAILY CHECK-IN', 'Sleep, energy, fatigue, soreness'],
            ['DAILY QUEST', 'A personalized training prescription'],
            ['WEEKLY REPORT', 'Adherence and evidenced progress'],
          ].map(([title, description]) => (
            <section key={title} className="rounded-xl border border-border p-5">
              <h2 className="font-semibold text-primary">{title}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{description}</p>
            </section>
          ))}
        </div>
        <div className="flex justify-center gap-3">
          <Link href="/auth/signup" className="rounded-lg bg-primary px-5 py-2.5 font-medium text-primary-foreground">Create Account</Link>
          <Link href="/" className="rounded-lg border border-border px-5 py-2.5 font-medium">Return Home</Link>
        </div>
      </div>
    </main>
  )
}
