import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getCurrentUser } from '@/lib/current-user'
import {
  getLevelProgress,
  getXPHistory,
  getQuestHistory,
  getSessionStats,
} from '@/modules/quest-lifecycle'

const progressSchema = z.object({
  range: z.string().optional().default('30'),
})

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: { code: 'UNAUTHENTICATED', message: 'Not signed in' } }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const parsed = progressSchema.parse({ range: searchParams.get('range') })
    const days = Math.min(Math.max(Number(parsed.range), 7), 90)

    const [progress, xpHistory, questHistory, sessionStats] = await Promise.all([
      getLevelProgress(user.id),
      getXPHistory(user.id, days),
      getQuestHistory(user.id, days),
      getSessionStats(user.id, days),
    ])

    return NextResponse.json({
      success: true,
      data: {
        progress,
        xpHistory,
        questHistory,
        sessionStats,
        days,
      },
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: { code: 'INVALID_INPUT', message: error.issues[0]?.message || 'Invalid input' } },
        { status: 400 }
      )
    }
    console.error('Progress route failed', error)
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'Unable to load progress' } },
      { status: 500 }
    )
  }
}
