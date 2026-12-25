'use client'

import { useCallback, useEffect, useState } from 'react'
import type { Quest } from '@/modules/planning/types'
import type { SessionLogRow } from '@/modules/quest-lifecycle/types'
import { getExerciseById } from '@/modules/exercise-catalogue/seed-data'
import { cn } from '@/lib/utils'
import { Pause, Play, Check, Plus, X, Loader2, Activity } from 'lucide-react'

interface SessionTrackerProps {
  quest: Quest
  onSessionUpdated?: () => void
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}

function showReps(reps: number | number[]): string {
  return Array.isArray(reps) ? `${reps[0]}..${reps[reps.length - 1]}` : String(reps)
}

export default function SessionTracker({ quest, onSessionUpdated }: SessionTrackerProps) {
  const [session, setSession] = useState<SessionLogRow | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const firstActivity =
    quest.prescription.main[0] ?? quest.prescription.warmup[0] ?? quest.prescription.cooldown[0] ?? null

  const fetchLogs = useCallback(async () => {
    try {
      const res = await fetch('/api/session-logs')
      if (!res.ok) throw new Error('Failed to load session logs')
      const result = await res.json()
      const logs: SessionLogRow[] = result.data.logs
      const questLog = logs.find((l) => l.quest_id === quest.id)
      setSession(questLog ?? null)
    } catch {
      setError('Unable to load session logs')
    }
  }, [quest.id])

  useEffect(() => {
    fetchLogs()
  }, [fetchLogs])

  // Live timer while a session is in progress and not paused
  useEffect(() => {
    if (!session || session.status !== 'in_progress') return
    const id = setInterval(() => setElapsed((e) => e + 1), 1000)
    return () => clearInterval(id)
  }, [session])

  const transition = async (action: 'pause' | 'resume' | 'complete' | 'stop') => {
    if (!session) return
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/session-logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: session.id, action }),
      })
      if (!res.ok) throw new Error(`Failed to ${action} session`)
      await fetchLogs()
      if (action === 'complete' || action === 'stop') {
        setElapsed(0)
        onSessionUpdated?.()
      }
    } catch {
      setError(`Unable to ${action} session`)
    } finally {
      setLoading(false)
    }
  }

  const startSession = async () => {
    if (!firstActivity) {
      setError('This quest has no exercises to track')
      return
    }
    setLoading(true)
    setError(null)
    try {
      const dose = firstActivity.dose
      const res = await fetch('/api/session-logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questId: quest.id,
          activityId: firstActivity.exercise_id,
          variantId: firstActivity.variant,
          plannedSets: dose.sets,
          plannedReps: Array.isArray(dose.reps) ? dose.reps[0] : dose.reps,
          plannedDurationSeconds: dose.duration_seconds ?? null,
          plannedLoadKg: dose.load_kg ?? null,
        }),
      })
      if (!res.ok) throw new Error('Failed to start session')
      await fetchLogs()
      setElapsed(0)
    } catch {
      setError('Unable to start session')
    } finally {
      setLoading(false)
    }
  }

  const logSet = async () => {
    if (!session) return
    setLoading(true)
    try {
      const res = await fetch('/api/session-logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: session.id,
          sets_completed: Number(session.sets_completed) + 1,
        }),
      })
      if (!res.ok) throw new Error('Failed to log set')
      await fetchLogs()
    } catch {
      setError('Unable to log set')
    } finally {
      setLoading(false)
    }
  }

  const exercise = firstActivity ? getExerciseById(firstActivity.exercise_id) : null
  const isActive = session?.status === 'in_progress'
  const isPaused = session?.status === 'paused'

  return (
    <section className="rounded-xl border border-border bg-card p-6 md:p-8">
      <div className="flex items-center gap-3 mb-4">
        <Activity className="h-5 w-5 text-primary" />
        <h2 className="text-lg font-bold text-foreground">Training Session</h2>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-destructive bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {!session ? (
        <div className="space-y-4">
          <div className="rounded-lg border border-border p-4">
            <p className="text-sm text-muted-foreground">No session started for this quest yet.</p>
            {firstActivity && (
              <div className="mt-3 space-y-1">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Current exercise</p>
                <div className="flex items-center justify-between p-3 rounded-lg border border-border bg-background">
                  <span className="text-sm">{exercise?.name || firstActivity.exercise_id}</span>
                  <span className="text-xs text-muted-foreground">
                    {firstActivity.variant} &middot; {firstActivity.dose.sets} x {showReps(firstActivity.dose.reps)}
                  </span>
                </div>
              </div>
            )}
          </div>
          <button
            onClick={startSession}
            disabled={loading || !firstActivity}
            className={loading
              ? 'w-full rounded-lg bg-muted px-4 py-2 text-sm font-medium text-muted-foreground disabled:opacity-60'
              : 'w-full rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors'}
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4 mr-2" />} Start session
          </button>
        </div>
      ) : isPaused ? (
        <div className="space-y-4">
          <div className="flex items-center gap-4 py-4 text-center">
            <div className="flex flex-col items-center">
              <span className="text-3xl font-bold text-foreground">{formatDuration(elapsed)}</span>
              <span className="text-xs text-muted-foreground">Elapsed</span>
            </div>
            <div className="h-10 w-px bg-border/50" />
            <div className="flex flex-col items-center">
              <span className="text-3xl font-bold text-muted-foreground">{session.sets_completed ?? 0}</span>
              <span className="text-xs text-muted-foreground">Sets</span>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => transition('resume')}
              disabled={loading}
              className="flex-1 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60 transition-colors"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4 mr-2" />} Resume
            </button>
            <button
              onClick={() => transition('stop')}
              disabled={loading}
              className="flex-1 rounded-lg border border-destructive bg-background px-4 py-2 text-sm font-medium text-destructive hover:bg-destructive/50 disabled:opacity-60 transition-colors"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <X className="h-4 w-4 mr-2" />} Stop
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="flex items-center gap-4 py-4 text-center">
            <div className="flex flex-col items-center">
              <span className={`text-3xl font-bold ${isActive ? 'text-primary' : 'text-muted-foreground'}`}>
                {formatDuration(elapsed)}
              </span>
              <span className="text-xs text-muted-foreground">Elapsed</span>
            </div>
            <div className="h-10 w-px bg-border/50" />
            <div className="flex flex-col items-center">
              <span className="text-3xl font-bold text-foreground">{session.sets_completed ?? 0}</span>
              <span className="text-xs text-muted-foreground">Sets</span>
            </div>
          </div>

          {firstActivity && (
            <div className="rounded-lg border border-border p-4 mb-6">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Current exercise</p>
              <div className="mt-3 flex items-center justify-between">
                <div>
                  <span className="text-sm font-medium text-foreground">
                    {exercise?.name || firstActivity.exercise_id}
                  </span>
                  <p className="text-xs text-muted-foreground">
                    {firstActivity.variant} &middot; {firstActivity.dose.sets} x {showReps(firstActivity.dose.reps)}
                    {firstActivity.dose.load_kg && ` &middot; ${firstActivity.dose.load_kg} kg`}
                  </p>
                </div>
                <button
                  onClick={logSet}
                  disabled={loading}
                  className={cn(
                    'rounded-lg px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-60',
                    loading
                      ? 'bg-muted text-muted-foreground'
                      : 'bg-primary text-primary-foreground hover:bg-primary/90'
                  )}
                >
                  {loading ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <Plus className="h-3 w-3 mr-1" />}Log set
                </button>
              </div>
            </div>
          )}

          <div className="flex gap-2">
            <button
              onClick={() => transition(isActive ? 'pause' : 'resume')}
              disabled={loading}
              className="flex-1 rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white hover:bg-amber-700 disabled:opacity-60 transition-colors"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : isActive ? (
                <>
                  <Pause className="h-4 w-4 mr-2" /> Pause
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 mr-2" /> Resume
                </>
              )}
            </button>
            <button
              onClick={() => transition('complete')}
              disabled={loading}
              className="flex-1 rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-60 transition-colors"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4 mr-2" />} Finish session
            </button>
          </div>
          {session.status === 'completed' && (
            <div className="mt-4 rounded-lg border border-green-600/30 bg-green-600/10 p-4">
              <Check className="h-5 w-5 text-green-400 mb-2" />
              <p className="text-sm text-green-400">
                Session completed in {formatDuration(elapsed)}.
              </p>
            </div>
          )}
        </>
      )}
    </section>
  )
}
