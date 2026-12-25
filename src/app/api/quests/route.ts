import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getCurrentUser } from '@/lib/current-user'
import { generateDailyQuest, saveQuest, getQuestsForDate, getLatestQuest } from '@/modules/planning/service'
import { getLocalDate } from '@/lib/utils'
const generateSchema = z.object({
  localDate: z.string().optional(),
})

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: { code: 'UNAUTHENTICATED', message: 'Not signed in' } }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const date = searchParams.get('date') || getLocalDate('UTC')

    const quests = await getQuestsForDate(user.id, date)
    const latest = quests.length > 0 ? quests[0] : await getLatestQuest(user.id)

    return NextResponse.json({
      success: true,
      data: { quests, latest, date },
    })
  } catch (error) {
    console.error('Quests route failed', error)
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'Unable to load quests' } },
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
    const { localDate } = generateSchema.parse(body)

    const date = localDate || getLocalDate('UTC')

    // Don't regenerate if a quest already exists for today
    const existing = await getQuestsForDate(user.id, date)
    if (existing.length > 0) {
      return NextResponse.json({
        success: true,
        data: { quest: existing[0], message: 'Quest already exists for this date' },
      })
    }

    const { quest, planResult } = await generateDailyQuest(user.id, date)
    await saveQuest(quest)

    return NextResponse.json({
      success: true,
      data: { quest, planResult },
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: { code: 'INVALID_INPUT', message: error.issues[0]?.message || 'Invalid input' } },
        { status: 400 }
      )
    }
    console.error('Generate quest route failed', error)
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'Unable to generate quest' } },
      { status: 500 }
    )
  }
}
