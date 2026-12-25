import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getCurrentUser } from '@/lib/current-user'
import { acceptQuest, startQuest, completeQuest, skipQuest } from '@/modules/quest-lifecycle'
import type { QuestStatus } from '@/modules/quest-lifecycle/types'

const actionSchema = z.object({
  action: z.enum(['accept', 'start', 'complete', 'skip']),
  outcome: z.enum(['completed', 'partially_completed']).optional(),
})

export async function POST(
  request: Request,
  { params }: { params: { questId: string } }
) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: { code: 'UNAUTHENTICATED', message: 'Not signed in' } }, { status: 401 })
    }

    const body = await request.json()
    const { action, outcome } = actionSchema.parse(body)

    let result: { xpAwarded?: number; status?: QuestStatus } | null = null

    switch (action) {
      case 'accept':
        await acceptQuest(params.questId, user.id)
        result = { status: 'accepted' }
        break
      case 'start':
        await startQuest(params.questId, user.id)
        result = { status: 'in_progress' }
        break
      case 'complete':
        if (!outcome) {
          return NextResponse.json(
            { error: { code: 'INVALID_INPUT', message: 'Outcome is required for complete action' } },
            { status: 400 }
          )
        }
        result = await completeQuest(params.questId, user.id, outcome)
        break
      case 'skip':
        await skipQuest(params.questId, user.id)
        result = { status: 'skipped' }
        break
    }

    return NextResponse.json({
      success: true,
      data: { questId: params.questId, action, ...result },
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: { code: 'INVALID_INPUT', message: error.issues[0]?.message || 'Invalid input' } },
        { status: 400 }
      )
    }
    if (error instanceof Error) {
      if (error.message.includes('not found')) {
        return NextResponse.json(
          { error: { code: 'NOT_FOUND', message: error.message } },
          { status: 404 }
        )
      }
      if (error.message.includes('Invalid quest transition')) {
        return NextResponse.json(
          { error: { code: 'INVALID_TRANSITION', message: error.message } },
          { status: 409 }
        )
      }
    }
    console.error('Quest action route failed', error)
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'Unable to perform quest action' } },
      { status: 500 }
    )
  }
}
