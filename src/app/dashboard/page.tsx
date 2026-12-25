import { redirect } from 'next/navigation'
import { cookies } from 'next/headers'
import { getDb, runMigrations } from '@/lib/db'
import { validateSession } from '@/lib/auth'
import { getCheckIn } from '@/modules/readiness/repository'
import { calculateReadinessScore, getReadinessLevel } from '@/modules/readiness/service'
import { getQuestsForDate, getLatestQuest } from '@/modules/planning/service'
import { getLevelProgress, getTotalXP, getSessionLogsForHunter } from '@/modules/quest-lifecycle'
import type { Quest } from '@/modules/planning/types'
import type { SessionLogRow } from '@/modules/quest-lifecycle/types'
import { getLocalDate } from '@/lib/utils'
import SignOutButton from '@/components/SignOutButton'
import LevelProgressCard from '@/components/dashboard/level-progress-card'
import ReadinessCard from '@/components/dashboard/readiness-card'
import QuestCard from '@/components/dashboard/quest-card'
import RecentActivity from '@/components/dashboard/recent-activity'
import ProgressStats from '@/components/dashboard/progress-stats'
import CheckInSection from '@/components/dashboard/check-in-section'

const SESSION_COOKIE_NAME = 'ascension_session'

interface User {
  id: string
  email: string
  hunter_name: string
  role: string
}

export default async function DashboardPage() {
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
    redirect('/auth/signin?redirect=/dashboard')
  }

  // Fetch all dashboard data
  const [checkIn, quests, progress, recentLogs] = await Promise.all([
    getCheckIn(user.id, getLocalDate('UTC')).catch(() => null),
    (async () => {
      const todayQuests = await getQuestsForDate(user.id, getLocalDate('UTC'))
      if (todayQuests.length > 0) return todayQuests
      const latest = await getLatestQuest(user.id)
      return latest ? [latest] : []
    })().catch(() => [] as Quest[]),
    (async () => {
      const [levelProgress, totalXP] = await Promise.all([
        getLevelProgress(user.id),
        getTotalXP(user.id),
      ])
      return { levelProgress, totalXP }
    })(),
    getSessionLogsForHunter(user.id).then((logs) => logs.slice(0, 5)).catch(() => [] as SessionLogRow[]),
  ])

  const readiness = checkIn ? calculateReadinessScore(checkIn) : null
  const readinessLevel = readiness ? getReadinessLevel(readiness) : null

  const latestQuest: Quest | null = quests.length > 0 ? quests[0] : null
  const totalQuests = quests.length
  const completedQuests = quests.filter((q) => q.status === 'completed').length

  const levelProgress = progress.levelProgress
  const totalXP = progress.totalXP

  return (
    <main className="min-h-screen px-4 py-10">
      <div className="mx-auto max-w-5xl space-y-6">
        <div>
          <p className="text-sm font-semibold text-primary">SYSTEM // ACTIVE</p>
          <h1 className="text-4xl font-bold">Hunter Dashboard</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Welcome back, {user.hunter_name}. Your local progression system is online.
          </p>
        </div>

        {/* Level / Rank / XP */}
        <LevelProgressCard
          level={levelProgress?.level ?? 1}
          rank={levelProgress?.rank ?? 'E'}
          xpIntoLevel={levelProgress?.xpIntoLevel ?? 0}
          xpForNextLevel={levelProgress?.xpForNextLevel ?? 100}
          progressPercent={levelProgress?.progressPercent ?? 0}
          totalXP={totalXP ?? 0}
        />

        {/* Top row: Readiness + Quest */}
        <div className="grid gap-6 sm:grid-cols-12">
          <div className="sm:col-span-5 lg:col-span-7">
            <ReadinessCard
              checkIn={checkIn}
              readiness={readiness as unknown as ReturnType<typeof calculateReadinessScore>}
              readinessLevel={readinessLevel}
            />
          </div>
          <div className="sm:col-span-7 lg:col-span-5">
            <QuestCard quest={latestQuest} />
          </div>
        </div>

        {/* Progress stats + Recent activity */}
        <div className="grid gap-6 sm:grid-cols-12">
          <div className="sm:col-span-4 lg:col-span-4">
            <ProgressStats
              totalQuests={totalQuests}
              completedQuests={completedQuests}
              totalXP={totalXP ?? 0}
              totalMinutes={0}
            />
          </div>
          <div className="sm:col-span-8 lg:col-span-8">
            <RecentActivity logs={recentLogs} />
          </div>
        </div>

        <CheckInSection checkIn={checkIn} />

        <div className="mt-6 flex items-center gap-4">
          <SignOutButton />
        </div>
      </div>
    </main>
  )
}
