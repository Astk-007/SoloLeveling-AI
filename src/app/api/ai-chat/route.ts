import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getCurrentUser } from '@/lib/current-user'
import { initializeProviders } from '@/lib/ai-provider/init'
import { getRegistry } from '@/lib/ai-provider/registry'
import { AIChatService } from '@/modules/ai-chat/service'
import { ProviderSelectionStrategy } from '@/lib/ai-provider/types'

const chatSchema = z.object({
  message: z.string().min(1, 'Message is required').max(2000, 'Message too long'),
  model: z.string().optional(),
  temperature: z.number().min(0).max(2).optional(),
  maxTokens: z.number().int().positive().optional(),
})

export const runtime = 'nodejs'

function getChatService(): AIChatService {
  let registry = getRegistry()
  if (registry.getAll().length === 0) {
    registry = initializeProviders({
      preferLocal: true,
      requireToolCalling: false,
    })
  }
  return new AIChatService({
    registry,
    defaultStrategy: { preferLocal: true, requireToolCalling: false } as ProviderSelectionStrategy,
  })
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json(
        { error: { code: 'UNAUTHENTICATED', message: 'Not signed in' } },
        { status: 401 },
      )
    }

    const body = await request.json()
    const { message, model, temperature, maxTokens } = chatSchema.parse(body)

    const chatService = getChatService()

    const requestBody = {
      messages: [{ role: 'user' as const, content: message }],
      model,
      temperature,
      maxTokens,
    }

    const result = await chatService.complete(requestBody)

    return NextResponse.json({
      success: true,
      data: {
        content: result.response.content,
        model: result.response.model,
        provider: result.provider,
        attempts: result.attempts,
        usage: result.response.usage,
      },
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: { code: 'INVALID_INPUT', message: error.issues[0]?.message || 'Invalid input' } },
        { status: 400 },
      )
    }

    const aiError = error as { code?: string; message?: string; provider?: string; statusCode?: number }

    let statusCode = 500
    if (aiError.statusCode) statusCode = aiError.statusCode
    else if (aiError.code === 'QUOTA_EXHAUSTED' || aiError.code === 'INSUFFICIENT_BALANCE') statusCode = 402
    else if (aiError.code === 'TOOL_CALLING_NOT_SUPPORTED') statusCode = 400
    else if (aiError.code === 'PROVIDER_UNAVAILABLE') statusCode = 503

    return NextResponse.json(
      {
        error: {
          code: aiError.code || 'INTERNAL_ERROR',
          message: aiError.message || 'AI chat failed',
          provider: aiError.provider,
        },
      },
      { status: statusCode },
    )
  }
}

export async function GET() {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json(
        { error: { code: 'UNAUTHENTICATED', message: 'Not signed in' } },
        { status: 401 },
      )
    }

    const chatService = getChatService()
    const status = chatService.getProviderStatus()

    return NextResponse.json({
      success: true,
      data: status,
    })
  } catch (error) {
    console.error('AI chat status route failed', error)
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'Unable to get AI provider status' } },
      { status: 500 },
    )
  }
}