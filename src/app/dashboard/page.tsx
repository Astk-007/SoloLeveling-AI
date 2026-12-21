import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

export default async function DashboardPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/signin?redirect=/dashboard')

  return (
    <main className="min-h-screen px-4 py-10">
      <div className="mx-auto max-w-5xl space-y-6">
        <div>
          <p className="text-sm font-semibold text-primary">SYSTEM // ACTIVE</p>
          <h1 className="text-4xl font-bold">Hunter Dashboard</h1>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <section className="rounded-xl border border-border p-5"><h2 className="font-semibold">Daily Quest</h2><p className="mt-2 text-sm text-muted-foreground">No quest is available until profile and check-in data are connected.</p></section>
          <section className="rounded-xl border border-border p-5"><h2 className="font-semibold">Readiness</h2><p className="mt-2 text-sm text-muted-foreground">Complete a daily check-in to estimate readiness.</p></section>
          <section className="rounded-xl border border-border p-5"><h2 className="font-semibold">Progress</h2><p className="mt-2 text-sm text-muted-foreground">Progress data appears after session activity.</p></section>
        </div>
      </div>
    </main>
  )
}
