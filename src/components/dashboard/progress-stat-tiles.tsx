'use client'

interface ProgressStatTileProps {
  label: string
  value: string | number
  delta?: string
  deltaGood?: boolean
}

export function ProgressStatTile({
  label,
  value,
  delta,
  deltaGood,
}: ProgressStatTileProps) {
  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{label}</p>
      <div className="mt-1 flex items-baseline gap-1">
        <span className="text-2xl font-bold text-foreground tabular-nums">{value}</span>
      </div>
      {delta && (
        <p className={`mt-1.5 text-xs font-medium ${
          deltaGood ? 'text-primary' : 'text-muted-foreground'
        }`}>
          {delta}
        </p>
      )}
    </div>
  )
}

interface ProgressStatRowProps {
  level: number
  rank: string
  totalXP: number
  xpIntoLevel: number
  xpForNextLevel: number
  progressPercent: number
}

export function ProgressStatRow({
  level,
  rank,
  totalXP,
  xpIntoLevel,
  xpForNextLevel,
  progressPercent,
}: ProgressStatRowProps) {
  const xpToNext = xpForNextLevel - xpIntoLevel
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <ProgressStatTile label="Hunter level" value={level} />
      <ProgressStatTile label="Rank" value={rank} />
      <ProgressStatTile label="Total XP" value={totalXP} />
      <ProgressStatTile
        label="XP to next level"
        value={xpToNext}
        delta={`${progressPercent}% to next level`}
        deltaGood={progressPercent > 0}
      />
    </div>
  )
}
