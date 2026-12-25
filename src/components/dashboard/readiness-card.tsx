import { CheckInWithMeta } from '@/modules/readiness/types'
import { Activity, Clock, Thermometer, HeartPulse } from 'lucide-react'
import { getReadinessLevel } from '@/modules/readiness/service'

interface ReadinessCardProps {
  checkIn: CheckInWithMeta | null
  readiness: ReturnType<typeof import('@/modules/readiness/service').calculateReadinessScore> | null
  readinessLevel: string | null
}

const readinessColors: Record<string, string> = {
  optimal: 'text-primary',
  good: 'text-green-400',
  moderate: 'text-yellow-400',
  poor: 'text-orange-400',
  rest_recommended: 'text-destructive',
}

export default function ReadinessCard({
  checkIn,
  readiness,
  readinessLevel,
}: ReadinessCardProps) {
  const colorClass = readinessLevel ? readinessColors[readinessLevel] : 'text-muted-foreground'

  if (!readiness) {
    return (
      <section className="rounded-xl border border-border bg-card p-6">
        <div className="flex items-center gap-3 mb-4">
          <HeartPulse className="h-5 w-5 text-muted-foreground" />
          <h2 className="text-lg font-bold text-foreground">Readiness</h2>
        </div>
        <div className="flex items-center gap-4 py-4 text-center">
          <div className="flex flex-col items-center">
            <span className="text-2xl font-bold text-muted-foreground">--</span>
            <span className="text-xs text-muted-foreground">Overall</span>
          </div>
          <div className="h-8 w-px bg-border/50" />
          <div className="flex flex-col items-center">
            <span className="text-2xl font-bold text-muted-foreground">--</span>
            <span className="text-xs text-muted-foreground">Energy</span>
          </div>
          <div className="h-8 w-px bg-border/50" />
          <div className="flex flex-col items-center">
            <span className="text-2xl font-bold text-muted-foreground">--</span>
            <span className="text-xs text-muted-foreground">Fatigue</span>
          </div>
        </div>
        <p className="mt-4 text-sm text-muted-foreground">
          Complete a daily check-in to estimate your readiness.
        </p>
      </section>
    )
  }

  const level = getReadinessLevel(readiness)

  return (
    <section className="rounded-xl border border-border bg-card p-6">
      <div className="flex items-center gap-3 mb-4">
        <div className={`rounded-lg bg-primary/10 p-3 ${colorClass}`}>
          <HeartPulse className="h-6 w-6" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-foreground">Readiness</h2>
          <p className={`text-sm font-medium capitalize ${colorClass}`}>
            {level} Readiness
          </p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4 mb-4">
        <div className="rounded-lg border border-border p-3">
          <div className="flex items-center justify-between mb-1">
            <Activity className="h-4 w-4 text-muted-foreground" />
            <span className={`text-sm font-bold ${colorClass}`}>{readiness.energy}</span>
          </div>
          <p className="text-xs text-muted-foreground">Energy</p>
        </div>
        <div className="rounded-lg border border-border p-3">
          <div className="flex items-center justify-between mb-1">
            <Thermometer className="h-4 w-4 text-muted-foreground" />
            <span className={`text-sm font-bold ${colorClass}`}>{readiness.fatigue}</span>
          </div>
          <p className="text-xs text-muted-foreground">Fatigue</p>
        </div>
        <div className="rounded-lg border border-border p-3">
          <div className="flex items-center justify-between mb-1">
            <Clock className="h-4 w-4 text-muted-foreground" />
            <span className={`text-sm font-bold ${colorClass}`}>{readiness.sleep}</span>
          </div>
          <p className="text-xs text-muted-foreground">Sleep</p>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground">
          {checkIn?.local_date ? `Last updated: ${checkIn.local_date}` : 'No data'}
        </span>
        <span className={`text-sm font-medium ${colorClass}`}>
          Score: {readiness.overall}/100
        </span>
      </div>

      {readiness.flags.length > 0 && (
        <div className="mt-3">
          <p className="text-xs font-medium text-foreground mb-1">Notices</p>
          <ul className="text-xs text-muted-foreground space-y-1 list-disc list-inside">
            {readiness.flags.map((flag) => (
              <li key={flag}>{flag.replace(/_/g, ' ')}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
