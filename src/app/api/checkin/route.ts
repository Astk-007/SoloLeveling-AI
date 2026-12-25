import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getCurrentUser } from '@/lib/current-user'
import { getCheckIn, upsertCheckIn } from '@/modules/readiness/repository'
import { calculateReadinessScore, getReadinessLevel } from '@/modules/readiness/service'
import { getLocalDate } from '@/lib/utils'

const checkInSchema = z.object({
  sleep_duration_minutes: z.number().int().nonnegative().optional(),
  sleep_quality: z.number().int().min(1).max(5).optional(),
  energy_level: z.number().int().min(1).max(5).optional(),
  fatigue_level: z.number().int().min(1).max(5).optional(),
  soreness_level: z.number().int().min(1).max(5).optional(),
  current_pain: z.string().optional(),
  changed_limitations: z.array(z.string()).optional(),
  available_time_minutes: z.number().int().positive().optional(),
  previous_session_feedback: z.enum(['easy', 'appropriate', 'too_difficult', 'none']).optional(),
})

export async function GET() {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: { code: 'UNAUTHENTICATED', message: 'Not signed in' } }, { status: 401 })
    }

    const localDate = getLocalDate('UTC')
    const checkIn = await getCheckIn(user.id, localDate)

    let readiness = null
    let readinessLevel = null
    if (checkIn) {
      readiness = calculateReadinessScore(checkIn)
      readinessLevel = getReadinessLevel(readiness)
    }

    return NextResponse.json({
      success: true,
      data: { checkIn, readiness, readinessLevel, localDate },
    })
  } catch (error) {
    console.error('Check-in route failed', error)
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'Unable to load check-in' } },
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
    const checkIn = checkInSchema.parse(body)

    const localDate = getLocalDate('UTC')
    const saved = await upsertCheckIn(user.id, localDate, checkIn)

    const readiness = calculateReadinessScore(saved)
    const readinessLevel = getReadinessLevel(readiness)

    return NextResponse.json({
      success: true,
      data: { checkIn: saved, readiness, readinessLevel, localDate },
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: { code: 'INVALID_INPUT', message: error.issues[0]?.message || 'Invalid input' } },
        { status: 400 }
      )
    }
    console.error('Save check-in route failed', error)
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'Unable to save check-in' } },
      { status: 500 }
    )
  }
}
