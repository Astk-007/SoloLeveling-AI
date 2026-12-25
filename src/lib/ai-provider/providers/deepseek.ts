// DeepSeek AI Provider - SYSTEM: ASCENSION
// Server-only. Connects to DeepSeek API with balance/quota error handling.

import { HTTPAIProvider } from '../http-provider'
import {
  AIProviderName,
  AIRequest,
  AIResponse,
  AIError,
  AIMessage,
  AIModel,
  ProviderConfig,
} from '../types'

export class DeepSeekProvider extends HTTPAIProvider {
  readonly name: AIProviderName = 'deepseek'

  constructor(config: ProviderConfig) {
    super(config)
  }

  get models(): AIModel[] {
    return this.config.models
  }

  async complete(request: AIRequest): Promise<AIResponse> {
    const apiKey = this.config.apiKey
    if (!apiKey) {
      throw this.createError(
        'INSUFFICIENT_BALANCE',
        'DeepSeek API key not configured',
        undefined,
        'Missing API key',
      )
    }

    const baseUrl = this.config.baseUrl ?? 'https://api.deepseek.com/v1'
    const model = request.model ?? this.config.defaultModel ?? 'deepseek-chat'

    const modelInfo = this.models.find((m) => m.id === model)

    if (request.tools && request.tools.length > 0) {
      if (!modelInfo?.capabilities.toolCalling) {
        throw this.createError(
          'TOOL_CALLING_NOT_SUPPORTED',
          `Tool calling is not supported with model ${model}`,
          400,
        )
      }
    }

    const url = `${baseUrl}/chat/completions`

    const deepseekRequest: Record<string, unknown> = {
      model,
      messages: request.messages.map((m) => ({
        role: m.role,
        content: m.content,
      })),
    }

    if (request.temperature !== undefined) {
      deepseekRequest.temperature = request.temperature
    }
    if (request.maxTokens !== undefined) {
      deepseekRequest.max_tokens = request.maxTokens
    }
    if (request.tools && request.tools.length > 0 && modelInfo?.capabilities.toolCalling) {
      deepseekRequest.tools = request.tools.map((t) => ({
        type: 'function',
        function: {
          name: t.name,
          description: t.description,
          parameters: t.parameters,
        },
      }))
      if (request.toolChoice) {
        deepseekRequest.tool_choice = request.toolChoice === 'auto' ? 'auto' : request.toolChoice === 'required' ? 'required' : 'none'
      }
    }

    try {
      const response = await this.fetchWithRetry(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(deepseekRequest),
      })

      const body = await this.handleResponse(response)
      const parsed = JSON.parse(body)

      const choice = parsed.choices?.[0]
      const content = choice?.message?.content ?? ''
      const toolCalls: AIMessage['toolCalls'] = []

      if (choice?.message?.tool_calls) {
        for (const tc of choice.message.tool_calls) {
          toolCalls.push({
            id: tc.id ?? crypto.randomUUID(),
            name: tc.function?.name ?? '',
            arguments: typeof tc.function?.arguments === 'string' ? JSON.parse(tc.function.arguments) : (tc.function?.arguments ?? {}),
          })
        }
      }

      return this.buildResponse(content, model, {
        promptTokens: parsed.usage?.prompt_tokens ?? 0,
        completionTokens: parsed.usage?.completion_tokens ?? 0,
        totalTokens: parsed.usage?.total_tokens ?? 0,
      })
    } catch (error) {
      if (error instanceof Error && 'code' in error) {
        throw error as unknown as AIError
      }
      throw this.createError(
        'NETWORK_ERROR',
        'Failed to connect to DeepSeek',
        undefined,
        error instanceof Error ? error.message : String(error),
      )
    }
  }

  async healthCheck(): Promise<{
    healthy: boolean
    latencyMs?: number
    error?: string
    availableModels: string[]
  }> {
    const apiKey = this.config.apiKey
    if (!apiKey) {
      return {
        healthy: false,
        error: 'DeepSeek API key not configured',
        availableModels: [],
      }
    }

    const baseUrl = this.config.baseUrl ?? 'https://api.deepseek.com/v1'
    const start = Date.now()

    try {
      const response = await this.fetchWithRetry(`${baseUrl}/models`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${apiKey}`,
        },
      })

      if (!response.ok) {
        const body = await this.responseText(response)
        return {
          healthy: false,
          latencyMs: Date.now() - start,
          error: `DeepSeek returned ${response.status}: ${body}`,
          availableModels: [],
        }
      }

      const body = await this.responseText(response)
      const parsed = JSON.parse(body)
      const availableModels = (parsed.data ?? []).map((m: Record<string, unknown>) => m.id as string)

      return {
        healthy: true,
        latencyMs: Date.now() - start,
        availableModels,
      }
    } catch (error) {
      return {
        healthy: false,
        latencyMs: Date.now() - start,
        error: error instanceof Error ? error.message : String(error),
        availableModels: [],
      }
    }
  }
}

// Default model capabilities for DeepSeek
export const DEFAULT_DEEPSEEK_MODELS: AIModel[] = [
  {
    id: 'deepseek-chat',
    name: 'DeepSeek Chat',
    provider: 'deepseek',
    capabilities: {
      toolCalling: true,
      maxTokens: 8192,
      contextWindow: 131072,
      supportsSystemPrompt: true,
      supportsStreaming: true,
    },
    default: true,
  },
  {
    id: 'deepseek-coder',
    name: 'DeepSeek Coder',
    provider: 'deepseek',
    capabilities: {
      toolCalling: true,
      maxTokens: 8192,
      contextWindow: 131072,
      supportsSystemPrompt: true,
      supportsStreaming: true,
    },
  },
]

export function createDeepSeekConfig(
  apiKey: string,
  baseUrl: string = 'https://api.deepseek.com/v1',
  enabled: boolean = true,
  defaultModel: string = 'deepseek-chat',
): ProviderConfig {
  return {
    name: 'deepseek',
    enabled,
    apiKey,
    baseUrl,
    defaultModel,
    timeoutMs: 30000,
    maxRetries: 2,
    models: DEFAULT_DEEPSEEK_MODELS,
  }
}