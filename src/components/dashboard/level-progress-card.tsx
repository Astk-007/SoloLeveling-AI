'use client'

import { Trophy } from 'lucide-react'

export interface LevelProgressCardProps {
  level: number
  rank: string
  xpIntoLevel: number
  xpForNextLevel: number
  progressPercent: number
  totalXP: number
}

export default function LevelProgressCard({
  level,
  rank,
  xpIntoLevel,
  xpForNextLevel,
  progressPercent,
  totalXP,
}: LevelProgressCardProps) {
  return (
    <section className="rounded-xl border border-border bg-card p-6">
      <div className="flex items-center gap-4 mb-4">
        <div className="rounded-lg bg-primary/10 p-3 text-primary">
          <Trophy className="h-6 w-6" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-foreground">Hunter Rank</h2>
          <p className="text-sm text-muted-foreground">
            Level {level} · {rank} Rank
          </p>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Experience</span>
          <span className="font-medium text-foreground">
            {totalXP.toLocaleString()} XP
          </span>
        </div>

        <div className="w-full bg-secondary rounded-full h-3 overflow-hidden border border-border/50">
          <div
            className="h-full bg-primary transition-all duration-700 ease-out"
            style={{ width: `${Math.min(progressPercent, 100)}%` }}
          />
        </div>

        <div className="flex justify-between text-xs text-muted-foreground">
          <span>{xpIntoLevel.toLocaleString()} / {xpForNextLevel.toLocaleString()} XP to next level</span>
          <span className="font-medium text-foreground">
            {progressPercent}% to Level {level + 1}
          </span>
        </div>

      </div>
    </section>
  )
}
