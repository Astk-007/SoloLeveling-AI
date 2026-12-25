import { NextResponse } from 'next/server'
import { getRegistry } from '@/lib/ai-provider/registry'

export const runtime = 'nodejs'

export async function GET() {
  try {
    const registry = getRegistry()
    const health = registry.getAllHealth()

    const allHealthy = health.length > 0 && health.every((h) => h.healthy)
    const anyHealthy = health.some((h) => h.healthy)

    return NextResponse.json({
      success: true,
      data: {
        providers: health,
        summary: {
          total: health.length,
          healthy: health.filter((h) => h.healthy).length,
          unhealthy: health.filter((h) => !h.healthy).length,
          anyAvailable: anyHealthy,
          allAvailable: allHealthy,
        },
      },
    })
  } catch (error) {
    console.error('AI health route failed', error)
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'Unable to check AI provider health' } },
      { status: 500 },
    )
  }
}