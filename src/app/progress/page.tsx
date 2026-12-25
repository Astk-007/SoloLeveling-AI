import { redirect } from 'next/navigation'
import { cookies } from 'next/headers'
import { validateSession } from '@/lib/auth'
import { getDb, runMigrations } from '@/lib/db'
import { ProgressStatRow } from '@/components/dashboard/progress-stat-tiles'
import XPTrendChart from '@/components/dashboard/xp-trend-chart'
import QuestStatusChart from '@/components/dashboard/quest-status-chart'
import SessionActivityChart from '@/components/dashboard/session-activity-chart'
import SignOutButton from '@/components/SignOutButton'

const SESSION_COOKIE_NAME = 'ascension_session'

interface User {
  id: string
  email: string
  hunter_name: string
  role: string
}

export default async function ProgressPage() {
  const cookieStore = cookies()
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value

  let user: User | null = null
  if (token) {
    const db = getDb()
    runMigrations(db)
    const validated = validateSession(db, token)
    if (validated) {
      user = validated.user
    }
  }

  if (!user) {
    redirect('/auth/signin?redirect=/progress')
  }

  const res = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/api/progress?range=30`, {
    headers: { Cookie: `${SESSION_COOKIE_NAME}=${token}` },
    cache: 'no-store',
  })

  let progress = null
  let xpHistory: Array<{ date: string; xpAmount: number }> = []
  let questHistory: Array<{ date: string; completed: number; total: number }> = []
  let sessionStats: Array<{ date: string; sessions: number; minutes: number }> = []

  if (res.ok) {
    const result = await res.json()
    progress = result.data.progress
    xpHistory = result.data.xpHistory ?? []
    questHistory = result.data.questHistory ?? []
    sessionStats = result.data.sessionStats ?? []
  }

  return (
    <main className="min-h-screen px-4 py-10">
      <div className="mx-auto max-w-5xl space-y-6">
        <div>
          <p className="text-sm font-semibold text-primary">SYSTEM // PROGRESS</p>
          <h1 className="text-4xl font-bold">Progress</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Your training history, XP progression, and session activity.
          </p>
        </div>

        {/* KPI stat row */}
        {progress && (
          <ProgressStatRow
            level={progress.level}
            rank={progress.rank}
            totalXP={progress.totalXP}
            xpIntoLevel={progress.xpIntoLevel}
            xpForNextLevel={progress.xpForNextLevel}
            progressPercent={progress.progressPercent}
          />
        )}

        {/* Charts row */}
        <div className="grid gap-6 sm:grid-cols-12">
          <div className="sm:col-span-7 lg:col-span-7">
            <XPTrendChart data={xpHistory} />
          </div>
          <div className="sm:col-span-5 lg:col-span-5">
            <QuestStatusChart data={questHistory} />
          </div>
        </div>

        <div className="grid gap-6 sm:grid-cols-12">
          <div className="sm:col-span-12 lg:col-span-6">
            <SessionActivityChart data={sessionStats} />
          </div>
        </div>

        <div className="mt-8 flex items-center gap-4">
          <SignOutButton />
        </div>
      </div>
    </main>
  )
}
