// AI Chat Service - SYSTEM: ASCENSION
// Pure TypeScript domain service - no side effects, no DB calls.
// Orchestrates AI provider selection, fallback, and error handling.

import {
  AIRequest,
  AIResponse,
  AIError,
  AIErrorCode,
  AIMessage,
  AITool,
  AIProviderName,
  ProviderSelectionStrategy,
} from '@/lib/ai-provider/types'
import { AIProviderRegistry } from '@/lib/ai-provider/registry'

export interface ChatServiceConfig {
  registry: AIProviderRegistry
  defaultStrategy: ProviderSelectionStrategy
}

export class AIChatService {
  private registry: AIProviderRegistry
  private defaultStrategy: ProviderSelectionStrategy

  constructor(config: ChatServiceConfig) {
    this.registry = config.registry
    this.defaultStrategy = config.defaultStrategy
  }

  getProviderStatus() {
    const all = this.registry.getAll()
    const healthMap = new Map(this.registry.getAllHealth().map((h) => [h.name, h]))

    return {
      total: all.length,
      enabled: all.filter((n) => this.registry.isEnabled(n)).length,
      healthy: all.filter((n) => {
        const h = healthMap.get(n)
        return h?.healthy ?? false
      }).length,
      providers: all.map((name) => {
        const config = this.registry.getConfig(name)
        const health = healthMap.get(name)
        return {
          name,
          enabled: config?.enabled ?? false,
          healthy: health?.healthy ?? false,
          models: config?.models.length ?? 0,
          hasApiKey: Boolean(config?.apiKey),
        }
      }),
    }
  }

  getAvailableModels() {
    return this.registry.getAvailableModels()
  }

  getProviderModels(name: AIProviderName) {
    return this.registry.getProviderModels(name)
  }

  async complete(request: AIRequest): Promise<{ response: AIResponse; provider: string; attempts: number }> {
    const strategy: ProviderSelectionStrategy = {
      preferLocal: this.defaultStrategy.preferLocal,
      requireToolCalling: Boolean(request.tools && request.tools.length > 0),
    }

    const attempts: Array<{ provider: string; error?: AIError }> = []
    let lastError: AIError | null = null

    for (let attempt = 0; attempt < 5; attempt++) {
      const selection = this.registry.selectProvider(strategy, request.model)
      if (!selection) {
        throw this.createError(
          'PROVIDER_UNAVAILABLE',
          'No AI providers available. Please configure at least one provider (Ollama, OpenAI, Groq, or DeepSeek).',
          'ollama',
          undefined,
          'No providers available',
        )
      }

      const { provider, model } = selection
      const providerName: AIProviderName = provider.name

      try {
        const requestWithModel: AIRequest = { ...request, model }
        const response = await provider.complete(requestWithModel)

        this.registry.recordSuccess(providerName)
        attempts.push({ provider: providerName })

        return {
          response,
          provider: providerName,
          attempts: attempts.length,
        }
      } catch (error) {
        const aiError = this.normalizeError(error, providerName)
        this.registry.recordFailure(providerName, aiError)

        attempts.push({ provider: providerName, error: aiError })
        lastError = aiError

        if (!aiError.retryable && aiError.code !== 'NETWORK_ERROR') {
          continue
        }

        if (aiError.retryable && attempt < 3) {
          continue
        }

        continue
      }
    }

    throw lastError ?? this.createError('UNKNOWN', 'All AI providers failed', 'ollama', undefined, 'All providers failed')
  }

  async checkAllHealth(): Promise<void> {
    const all = this.registry.getAll()
    await Promise.all(
      all.map(async (name) => {
        const provider = this.registry.get(name)
        if (!provider) return

        try {
          const health = await provider.healthCheck()
          this.registry.recordHealth(name, {
            name,
            healthy: health.healthy,
            latencyMs: health.latencyMs,
            lastChecked: new Date().toISOString(),
            error: health.error,
            availableModels: health.availableModels,
          })
        } catch (error) {
          this.registry.recordHealth(name, {
            name,
            healthy: false,
            lastChecked: new Date().toISOString(),
            error: error instanceof Error ? error.message : String(error),
            availableModels: [],
          })
        }
      }),
    )
  }

  async checkProviderHealth(name: AIProviderName): Promise<void> {
    const provider = this.registry.get(name)
    if (!provider) return

    try {
      const health = await provider.healthCheck()
      this.registry.recordHealth(name, {
        name,
        healthy: health.healthy,
        latencyMs: health.latencyMs,
        lastChecked: new Date().toISOString(),
        error: health.error,
        availableModels: health.availableModels,
      })
    } catch (error) {
      this.registry.recordHealth(name, {
        name,
        healthy: false,
        lastChecked: new Date().toISOString(),
        error: error instanceof Error ? error.message : String(error),
        availableModels: [],
      })
    }
  }

  private createError(
    code: AIErrorCode,
    message: string,
    providerName: AIProviderName,
    statusCode?: number,
    originalError?: string,
  ): AIError {
    return { code, message, provider: providerName, retryable: false, statusCode, originalError }
  }

  private normalizeError(error: unknown, providerName: AIProviderName): AIError {
    if (error instanceof Error && 'code' in error && 'provider' in error) {
      return error as unknown as AIError
    }
    return {
      code: 'UNKNOWN',
      message: error instanceof Error ? error.message : String(error),
      provider: providerName,
      retryable: false,
      originalError: error instanceof Error ? error.stack : String(error),
    }
  }

  static buildTextRequest(
    message: string,
    systemPrompt?: string,
    model?: string,
    tools?: AITool[],
  ): AIRequest {
    const messages: AIMessage[] = []
    if (systemPrompt) {
      messages.push({ role: 'system', content: systemPrompt })
    }
    messages.push({ role: 'user', content: message })

    return {
      messages,
      model,
      temperature: 0.7,
      maxTokens: 2000,
      tools,
    }
  }
}

export const DEFAULT_SYSTEM_PROMPT = `You are an AI assistant for SYSTEM: ASCENSION, a personal development and fitness tracking application inspired by Solo Leveling.

You help users with:
- Understanding their quests and progress
- Interpreting readiness scores and health metrics
- Planning workouts and daily activities
- Providing motivation and guidance

Keep responses concise, encouraging, and focused on the user's personal growth journey.`