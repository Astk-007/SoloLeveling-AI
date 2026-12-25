import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getCurrentUser } from '@/lib/current-user'
import {
  startSessionLog,
  updateSessionLog,
  completeSessionLog,
  pauseSessionLog,
  resumeSessionLog,
  stopSessionLog,
  getSessionLogsForHunter,
} from '@/modules/quest-lifecycle'

const startSchema = z.object({
  questId: z.string(),
  activityId: z.string(),
  variantId: z.string().optional().nullable(),
  plannedSets: z.number().int().positive().optional().nullable(),
  plannedReps: z.string().optional().nullable(),
  plannedDurationSeconds: z.number().int().positive().optional().nullable(),
  plannedLoadKg: z.number().positive().optional().nullable(),
  notes: z.string().optional().nullable(),
})

const updateSchema = z.object({
  sessionId: z.string(),
  sets_completed: z.number().int().nonnegative().optional(),
  reps_completed: z.string().optional(),
  duration_seconds: z.number().int().nonnegative().optional(),
  distance_meters: z.number().positive().optional(),
  load_kg: z.number().positive().optional(),
  rpe: z.number().int().min(1).max(10).optional(),
  discomfort_level: z.number().int().min(0).max(10).optional(),
  notes: z.string().optional(),
  status: z.enum(['in_progress', 'completed', 'paused', 'stopped', 'skipped']).optional(),
  skip_reason: z.string().optional().nullable(),
  completed_at: z.string().optional().nullable(),
})

const actionSchema = z.object({
  sessionId: z.string(),
  action: z.enum(['complete', 'pause', 'resume', 'stop']),
})

export async function GET() {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: { code: 'UNAUTHENTICATED', message: 'Not signed in' } }, { status: 401 })
    }

    const logs = await getSessionLogsForHunter(user.id)
    return NextResponse.json({ success: true, data: { logs } })
  } catch (error) {
    console.error('Session logs route failed', error)
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'Unable to load session logs' } },
      { status: 500 }
    )
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: { code: 'UNAUTHENTICATED', message: 'Not signed in' } }, { status: 401 })
    }

    const body = await request.json()

    // Start a new session log
    if (body.activityId) {
      const parsed = startSchema.parse(body)
      const { id } = await startSessionLog({
        questId: parsed.questId,
        hunterId: user.id,
        activityId: parsed.activityId,
        variantId: parsed.variantId ?? null,
        plannedSets: parsed.plannedSets ?? null,
        plannedReps: parsed.plannedReps ?? null,
        plannedDurationSeconds: parsed.plannedDurationSeconds ?? null,
        plannedLoadKg: parsed.plannedLoadKg ?? null,
        notes: parsed.notes ?? null,
      })
      return NextResponse.json({ success: true, data: { sessionId: id } })
    }

    // Update an existing session log
    if (body.sessionId) {
      const parsed = updateSchema.parse(body)
      await updateSessionLog(parsed.sessionId, {
        sets_completed: parsed.sets_completed,
        reps_completed: parsed.reps_completed,
        duration_seconds: parsed.duration_seconds,
        distance_meters: parsed.distance_meters,
        load_kg: parsed.load_kg,
        rpe: parsed.rpe,
        discomfort_level: parsed.discomfort_level,
        notes: parsed.notes,
        status: parsed.status,
        skip_reason: parsed.skip_reason,
        completed_at: parsed.completed_at,
      })
      return NextResponse.json({ success: true })
    }

    // Transition a session log (complete/pause/resume/stop)
    const parsed = actionSchema.parse(body)
    switch (parsed.action) {
      case 'complete':
        await completeSessionLog(parsed.sessionId)
        break
      case 'pause':
        await pauseSessionLog(parsed.sessionId)
        break
      case 'resume':
        await resumeSessionLog(parsed.sessionId)
        break
      case 'stop':
        await stopSessionLog(parsed.sessionId)
        break
    }
    return NextResponse.json({ success: true })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: { code: 'INVALID_INPUT', message: error.issues[0]?.message || 'Invalid input' } },
        { status: 400 }
      )
    }
    if (error instanceof Error && error.message.includes('not found')) {
      return NextResponse.json(
        { error: { code: 'NOT_FOUND', message: error.message } },
        { status: 404 }
      )
    }
    console.error('Session log route failed', error)
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'Unable to process session log' } },
      { status: 500 }
    )
  }
}
