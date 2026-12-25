'use client'

import { useCallback, useState } from 'react'
import { Play, Check, X, Loader2, Activity, RefreshCw } from 'lucide-react'
import type { Quest } from '@/modules/planning/types'
import { getExerciseById } from '@/modules/exercise-catalogue/seed-data'
import SessionTracker from './session-tracker'

interface QuestCardProps {
  quest: Quest | null
  onQuestUpdated?: () => void
}

const statusColors: Record<string, string> = {
  generated: 'text-muted-foreground',
  accepted: 'text-primary',
  in_progress: 'text-primary',
  completed: 'text-green-400',
  partially_completed: 'text-yellow-400',
  skipped: 'text-muted-foreground',
  superseded: 'text-muted-foreground',
  expired: 'text-muted-foreground',
}

const statusLabels: Record<string, string> = {
  generated: 'Generated',
  accepted: 'Accepted',
  in_progress: 'In Progress',
  completed: 'Completed',
  partially_completed: 'Partially Completed',
  skipped: 'Skipped',
  superseded: 'Superseded',
  expired: 'Expired',
}

export default function QuestCard({ quest: initialQuest, onQuestUpdated }: QuestCardProps) {
  const [quest, setQuest] = useState<Quest | null>(initialQuest)
  const [loading, setLoading] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const refreshQuest = useCallback(async () => {
    try {
      const res = await fetch(`/api/quests?date=${quest?.local_date || ''}`)
      if (!res.ok) throw new Error('Failed to load quest')
      const result = await res.json()
      const fresh: Quest | null = result.data.quests?.[0] ?? result.data.latest ?? null
      setQuest(fresh)
    } catch {
      // Keep current quest state on refresh failure
    }
  }, [quest?.local_date])

  const handleAction = useCallback(
    async (action: string, outcome?: string) => {
      setError(null)
      setLoading(action)
      try {
        let response: Response
        if (action === 'generate') {
          response = await fetch('/api/quests', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({}),
          })
        } else {
          if (!quest) throw new Error('No quest to act on')
          response = await fetch(`/api/quests/${quest.id}/action`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action, ...(outcome ? { outcome } : {}) }),
          })
        }
        if (!response.ok) {
          const result = await response.json()
          setError(result.error?.message || 'Action failed')
          return
        }
        await refreshQuest()
        onQuestUpdated?.()
      } catch {
        setError('Unable to complete action')
      } finally {
        setLoading(null)
      }
    },
    [quest, refreshQuest, onQuestUpdated]
  )

  const questToDisplay = quest

  if (!questToDisplay) {
    return (
      <section className="rounded-xl border border-border bg-card p-6">
        <div className="flex items-center gap-3 mb-4">
          <Activity className="h-5 w-5 text-muted-foreground" />
          <h2 className="text-lg font-bold text-foreground">Daily Quest</h2>
        </div>
        <div className="flex flex-col items-center justify-center py-8 text-center">
          <p className="text-sm text-muted-foreground mb-4">
            No quest available yet. Generate your first quest to begin.
          </p>
          <button
            onClick={() => handleAction('generate')}
            disabled={loading === 'generate'}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {loading === 'generate' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              'Generate Daily Quest'
            )}
          </button>
        </div>
      </section>
    )
  }

  const totalExercises =
    questToDisplay.prescription.warmup.length +
    questToDisplay.prescription.main.length +
    questToDisplay.prescription.cooldown.length

  return (
    <section className="rounded-xl border border-border bg-card p-6">
      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-3">
          <Activity className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-bold text-foreground">Daily Quest</h2>
        </div>
        <button
          onClick={refreshQuest}
          disabled={loading !== null}
          className="rounded-lg p-2 text-muted-foreground hover:text-foreground transition-colors disabled:opacity-50"
          title="Refresh"
        >
          <RefreshCw className="h-4 w-4" />
        </button>
        <span
          className={`text-xs font-medium px-2 py-1 rounded-full border uppercase ${statusColors[questToDisplay.status]}`}
        >
          {statusLabels[questToDisplay.status]}
        </span>
      </div>

      <h3 className="font-bold text-foreground mb-1">{questToDisplay.title}</h3>
      <p className="text-sm text-muted-foreground mb-4">{questToDisplay.purpose}</p>

      <div className="grid grid-cols-2 gap-4 mb-4">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm text-muted-foreground">
            {totalExercises} exercises
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">~{questToDisplay.estimated_total_minutes} min</span>
        </div>
      </div>

      <div className="space-y-2 mb-4">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Session</p>
        <div className="rounded-lg border border-border p-3 text-sm">
          {[...questToDisplay.prescription.warmup, ...questToDisplay.prescription.main, ...questToDisplay.prescription.cooldown].map(
            (ex, i) => {
              const exercise = getExerciseById(ex.exercise_id)
              return (
                <div
                  key={i}
                  className="flex items-center justify-between text-xs text-muted-foreground"
                >
                  <span>{exercise?.name || ex.exercise_id}</span>
                  <span>{ex.variant}</span>
                </div>
              )
            }
          )}
        </div>
      </div>

      {questToDisplay.status === 'in_progress' && (
        <SessionTracker quest={questToDisplay} onSessionUpdated={onQuestUpdated} />
      )}

      {error && (
        <div className="mb-4 rounded-lg border border-destructive bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {questToDisplay.status === 'generated' && (
          <>
            <button
              onClick={() => handleAction('accept')}
              disabled={loading === 'accept'}
              className="flex-1 min-w-[120px] justify-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
            >
              {loading === 'accept' ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Accept Quest'}
            </button>
            <button
              onClick={() => handleAction('skip')}
              disabled={loading === 'skip'}
              className="flex-1 min-w-[120px] justify-center rounded-lg border border-input bg-background px-4 py-2 text-sm font-medium text-foreground hover:bg-accent disabled:opacity-50 transition-colors"
            >
              {loading === 'skip' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <X className="h-4 w-4 mr-2" />{'Skip'}
                </>
              )}
            </button>
          </>
        )}
        {questToDisplay.status === 'accepted' && (
          <>
            <button
              onClick={() => handleAction('start')}
              disabled={loading === 'start'}
              className="flex-1 min-w-[120px] justify-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
            >
              {loading === 'start' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <Play className="h-4 w-4 mr-2" />{'Start Session'}
                </>
              )}
            </button>
            <button
              onClick={() => handleAction('skip')}
              disabled={loading === 'skip'}
              className="flex-1 min-w-[120px] justify-center rounded-lg border border-input bg-background px-4 py-2 text-sm font-medium text-foreground hover:bg-accent disabled:opacity-50 transition-colors"
            >
              {loading === 'skip' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <X className="h-4 w-4 mr-2" />{'Skip'}
                </>
              )}
            </button>
          </>
        )}
        {questToDisplay.status === 'in_progress' && (
          <>
            <button
              onClick={() => handleAction('complete', 'completed')}
              disabled={loading === 'complete'}
              className="flex-1 min-w-[120px] justify-center rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50 transition-colors"
            >
              {loading === 'complete' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <Check className="h-4 w-4 mr-2" />{'Complete'}
                </>
              )}
            </button>
            <button
              onClick={() => handleAction('complete', 'partially_completed')}
              disabled={loading === 'complete'}
              className="flex-1 min-w-[120px] justify-center rounded-lg bg-yellow-600 px-4 py-2 text-sm font-medium text-white hover:bg-yellow-700 disabled:opacity-50 transition-colors"
            >
              {loading === 'complete' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <Check className="h-4 w-4 mr-2" />{'Partial'}
                </>
              )}
            </button>
          </>
        )}
        {(questToDisplay.status === 'completed' || questToDisplay.status === 'partially_completed') && (
          <div className="flex-1 min-w-[120px] justify-center rounded-lg bg-green-600/20 border border-green-600/30 px-4 py-2 text-sm font-medium text-green-400">
            {questToDisplay.xp_budget}{' XP awarded'}
          </div>
        )}
      </div>
    </section>
  )
}
