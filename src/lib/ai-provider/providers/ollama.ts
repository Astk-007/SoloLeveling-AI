// Ollama AI Provider - Local AI Support - SYSTEM: ASCENSION
// Server-only. Connects to a local Ollama instance for free, local AI.
// Application remains fully usable when Ollama is unavailable.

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

export class OllamaProvider extends HTTPAIProvider {
  readonly name: AIProviderName = 'ollama'

  constructor(config: ProviderConfig) {
    super(config)
  }

  get models(): AIModel[] {
    return this.config.models.map((m) => ({
      ...m,
      capabilities: {
        ...m.capabilities,
        toolCalling: m.capabilities.toolCalling ?? false,
      },
    }))
  }

  async complete(request: AIRequest): Promise<AIResponse> {
    const baseUrl = this.config.baseUrl ?? 'http://localhost:11434'
    const model = request.model ?? this.config.defaultModel ?? 'llama3.2'

    // Ollama chat endpoint
    const url = `${baseUrl}/api/chat`

    // Build Ollama request
    const ollamaRequest: Record<string, unknown> = {
      model,
      messages: request.messages.map((m) => ({
        role: m.role,
        content: m.content,
      })),
      stream: false,
    }

    if (request.temperature !== undefined) {
      ollamaRequest.temperature = request.temperature
    }
    if (request.maxTokens !== undefined) {
      ollamaRequest.num_predict = request.maxTokens
    }

    // Only pass tools if the model supports tool calling
    const modelInfo = this.models.find((m) => m.id === model)
    if (request.tools && request.tools.length > 0 && modelInfo?.capabilities.toolCalling) {
      ollamaRequest.tools = request.tools.map((t) => ({
        type: 'function',
        function: {
          name: t.name,
          description: t.description,
          parameters: t.parameters,
        },
      }))
      if (request.toolChoice === 'required') {
        ollamaRequest.format = 'json'
      }
    }

    try {
      const response = await this.fetchWithRetry(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(ollamaRequest),
      })

      const body = await this.handleResponse(response)
      const parsed = JSON.parse(body)

      const content = parsed.message?.content ?? ''
      const toolCalls: AIMessage['toolCalls'] = []

      if (parsed.message?.tool_calls) {
        for (const tc of parsed.message.tool_calls) {
          toolCalls.push({
            id: tc.id ?? crypto.randomUUID(),
            name: tc.function?.name ?? '',
            arguments: tc.function?.arguments ?? {},
          })
        }
      }

      return this.buildResponse(content, model, {
        promptTokens: parsed.prompt_eval_count ?? 0,
        completionTokens: parsed.eval_count ?? 0,
        totalTokens: (parsed.prompt_eval_count ?? 0) + (parsed.eval_count ?? 0),
      })
    } catch (error) {
      if (error instanceof Error && 'code' in error) {
        throw error as unknown as AIError
      }
      throw this.createError(
        'NETWORK_ERROR',
        'Failed to connect to Ollama',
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
    const baseUrl = this.config.baseUrl ?? 'http://localhost:11434'
    const start = Date.now()

    try {
      const response = await this.fetchWithRetry(`${baseUrl}/api/tags`, {
        method: 'GET',
      })

      if (!response.ok) {
        const body = await this.responseText(response)
        return {
          healthy: false,
          latencyMs: Date.now() - start,
          error: `Ollama returned ${response.status}: ${body}`,
          availableModels: [],
        }
      }

      const body = await this.responseText(response)
      const parsed = JSON.parse(body)
      const availableModels = (parsed.models ?? []).map((m: Record<string, unknown>) => m.name as string)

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

// Default model capabilities for Ollama
export const DEFAULT_OLLAMA_MODELS: AIModel[] = [
  {
    id: 'llama3.2',
    name: 'Llama 3.2',
    provider: 'ollama',
    capabilities: {
      toolCalling: true,
      maxTokens: 4096,
      contextWindow: 128000,
      supportsSystemPrompt: true,
      supportsStreaming: true,
    },
    default: true,
  },
  {
    id: 'llama3.1',
    name: 'Llama 3.1',
    provider: 'ollama',
    capabilities: {
      toolCalling: true,
      maxTokens: 4096,
      contextWindow: 128000,
      supportsSystemPrompt: true,
      supportsStreaming: true,
    },
  },
  {
    id: 'mistral',
    name: 'Mistral',
    provider: 'ollama',
    capabilities: {
      toolCalling: false,
      maxTokens: 4096,
      contextWindow: 32000,
      supportsSystemPrompt: true,
      supportsStreaming: true,
    },
  },
  {
    id: 'phi3',
    name: 'Phi-3',
    provider: 'ollama',
    capabilities: {
      toolCalling: false,
      maxTokens: 4096,
      contextWindow: 128000,
      supportsSystemPrompt: true,
      supportsStreaming: true,
    },
  },
]

export function createOllamaConfig(
  baseUrl: string = 'http://localhost:11434',
  enabled: boolean = true,
  defaultModel: string = 'llama3.2',
): ProviderConfig {
  return {
    name: 'ollama',
    enabled,
    baseUrl,
    defaultModel,
    timeoutMs: 60000,
    maxRetries: 2,
    models: DEFAULT_OLLAMA_MODELS,
  }
}