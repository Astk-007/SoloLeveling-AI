import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/current-user'
import { getProfile } from '@/modules/profile/repository'
import { getLevelProgress } from '@/modules/quest-lifecycle'

export async function GET() {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: { code: 'UNAUTHENTICATED', message: 'Not signed in' } }, { status: 401 })
    }

    const profile = await getProfile(user.id)
    if (!profile) {
      return NextResponse.json({ error: { code: 'PROFILE_NOT_FOUND', message: 'Hunter profile not found' } }, { status: 404 })
    }

    const progress = await getLevelProgress(user.id)

    return NextResponse.json({
      success: true,
      data: { profile, progress },
    })
  } catch (error) {
    console.error('Profile route failed', error)
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'Unable to load profile' } },
      { status: 500 }
    )
  }
}
