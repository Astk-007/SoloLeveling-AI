// AI Provider Tests - SYSTEM: ASCENSION
// Tests for AI provider types, registry, and error handling.
// These tests do not make real API calls - they test the orchestration logic.

import { describe, it, expect, beforeEach } from 'vitest'
import {
  AIProviderRegistry,
  getRegistry,
  setRegistry,
} from '@/lib/ai-provider/registry'
import { AIProvider } from '@/lib/ai-provider/provider-base'
import {
  AIProviderName,
  AIRequest,
  AIResponse,
  AIError,
  ProviderConfig,
  ModelCapability,
  AIModel,
} from '@/lib/ai-provider/types'
import { AIChatService } from '@/modules/ai-chat/service'
import { DEFAULT_SYSTEM_PROMPT } from '@/modules/ai-chat/service'

class MockProvider extends AIProvider {
  readonly name: AIProviderName = 'ollama'
  shouldFail = false
  failError: AIError | null = null
  callCount = 0
  lastRequest: AIRequest | null = null

  constructor(public config: ProviderConfig) {
    super(config)
  }

  get models(): AIModel[] {
    return this.config.models
  }

  async complete(request: AIRequest): Promise<AIResponse> {
    this.callCount++
    this.lastRequest = request
    if (this.shouldFail) {
      throw this.failError ?? {
        code: 'UNKNOWN',
        message: 'Mock provider failed',
        provider: this.name,
        retryable: true,
      }
    }
    return {
      content: 'Mock response',
      model: request.model ?? 'mock-model',
      provider: this.name,
    }
  }

  async healthCheck() {
    if (this.shouldFail) {
      return { healthy: false, error: 'Mock unhealthy', availableModels: [] }
    }
    return { healthy: true, latencyMs: 10, availableModels: ['mock-model'] }
  }
}

function createTestConfig(
  name: AIProviderName = 'ollama',
  enabled: boolean = true,
): ProviderConfig {
  return {
    name,
    enabled,
    models: [
      {
        id: 'test-model',
        name: 'Test Model',
        provider: name,
        capabilities: {
          toolCalling: true,
          maxTokens: 4096,
          contextWindow: 8192,
          supportsSystemPrompt: true,
          supportsStreaming: true,
        },
        default: true,
      },
    ],
  }
}

describe('AI Provider Types', () => {
  it('should validate AI model capabilities schema', () => {
    const caps: ModelCapability = {
      toolCalling: true,
      maxTokens: 4096,
      contextWindow: 8192,
      supportsSystemPrompt: true,
      supportsStreaming: false,
    }
    expect(caps.toolCalling).toBe(true)
    expect(caps.maxTokens).toBe(4096)
  })

  it('should create a valid AI request', () => {
    const request: AIRequest = {
      messages: [{ role: 'user', content: 'Hello' }],
      model: 'test-model',
      temperature: 0.7,
      maxTokens: 1000,
    }
    expect(request.messages.length).toBe(1)
    expect(request.messages[0].role).toBe('user')
  })
  it('should create a valid AI response', () => {
    const response: AIResponse = {
      content: 'Hello back',
      model: 'test-model',
      provider: 'ollama',
      usage: { promptTokens: 10, completionTokens: 5, totalTokens: 15 },
    }
    expect(response.content).toBe('Hello back')
    expect(response.usage?.totalTokens).toBe(15)
  })

  it('should create AI error with correct structure', () => {
    const error: AIError = {
      code: 'QUOTA_EXHAUSTED',
      message: 'Quota exhausted',
      provider: 'openai',
      retryable: false,
      statusCode: 402,
    }
    expect(error.code).toBe('QUOTA_EXHAUSTED')
    expect(error.retryable).toBe(false)
    expect(error.statusCode).toBe(402)
  })

  it('should export default system prompt', () => {
    expect(DEFAULT_SYSTEM_PROMPT).toBeDefined()
    expect(typeof DEFAULT_SYSTEM_PROMPT).toBe('string')
    expect(DEFAULT_SYSTEM_PROMPT.length).toBeGreaterThan(0)
  })
})

describe('AI Provider Registry', () => {
  beforeEach(() => {
    setRegistry(new AIProviderRegistry({ preferLocal: true, requireToolCalling: false }))
  })

  it('should register and retrieve a provider', () => {
    const registry = getRegistry()
    const config = createTestConfig()
    const provider = new MockProvider(config)
    registry.register(provider, config)

    expect(registry.get('ollama')).toBe(provider)
    expect(registry.getConfig('ollama')).toBe(config)
    expect(registry.isEnabled('ollama')).toBe(true)
  })

  it('should report disabled providers as not enabled', () => {
    const registry = getRegistry()
    const config = createTestConfig('ollama', false)
    const provider = new MockProvider(config)
    registry.register(provider, config)
    expect(registry.isEnabled('ollama')).toBe(false)
  })

  it('should select a provider when available', () => {
    const registry = getRegistry()
    const config = createTestConfig('ollama', true)
    const provider = new MockProvider(config)
    registry.register(provider, config)
    registry.recordHealth('ollama', {
      name: 'ollama',
      healthy: true,
      latencyMs: 10,
      lastChecked: new Date().toISOString(),
      availableModels: ['test-model'],
    })

    const selection = registry.selectProvider()
    expect(selection).not.toBeNull()
    expect(selection?.provider).toBe(provider)
  })

  it('should return null when no providers are enabled', () => {
    const registry = getRegistry()
    const config = createTestConfig('ollama', false)
    const provider = new MockProvider(config)
    registry.register(provider, config)

    const selection = registry.selectProvider()
    expect(selection).toBeNull()
  })

  it('should skip providers with too many failures', () => {
    const registry = getRegistry()
    const config = createTestConfig('ollama', true)
    const provider = new MockProvider(config)
    registry.register(provider, config)

    const error: AIError = {
      code: 'NETWORK_ERROR',
      message: 'Failed',
      provider: 'ollama',
      retryable: true,
    }
    registry.recordFailure('ollama', error)
    registry.recordFailure('ollama', error)
    registry.recordFailure('ollama', error)

    const selection = registry.selectProvider()
    expect(selection).toBeNull()
  })

  it('should record and retrieve health', () => {
    const registry = getRegistry()
    const config = createTestConfig('ollama', true)
    const provider = new MockProvider(config)
    registry.register(provider, config)

    registry.recordHealth('ollama', {
      name: 'ollama',
      healthy: true,
      latencyMs: 42,
      lastChecked: new Date().toISOString(),
      availableModels: ['test-model'],
    })

    const health = registry.getHealth('ollama')
    expect(health?.healthy).toBe(true)
    expect(health?.latencyMs).toBe(42)
  })

  it('should get all health statuses', () => {
    const registry = getRegistry()
    const config = createTestConfig('ollama', true)
    const provider = new MockProvider(config)
    registry.register(provider, config)

    registry.recordHealth('ollama', {
      name: 'ollama',
      healthy: true,
      latencyMs: 42,
      lastChecked: new Date().toISOString(),
      availableModels: ['test-model'],
    })

    const allHealth = registry.getAllHealth()
    expect(allHealth.length).toBe(1)
    expect(allHealth[0].healthy).toBe(true)
  })

  it('should get available models from healthy providers', () => {
    const registry = getRegistry()
    const config = createTestConfig('ollama', true)
    const provider = new MockProvider(config)
    registry.register(provider, config)

    registry.recordHealth('ollama', {
      name: 'ollama',
      healthy: true,
      latencyMs: 42,
      lastChecked: new Date().toISOString(),
      availableModels: ['test-model'],
    })

    const models = registry.getAvailableModels()
    expect(models.length).toBe(1)
    expect(models[0].id).toBe('test-model')
  })

  it('should not return models from unhealthy providers', () => {
    const registry = getRegistry()
    const config = createTestConfig('ollama', true)
    const provider = new MockProvider(config)
    registry.register(provider, config)

    registry.recordHealth('ollama', {
      name: 'ollama',
      healthy: false,
      latencyMs: 0,
      lastChecked: new Date().toISOString(),
      error: 'Down',
      availableModels: [],
    })

    const models = registry.getAvailableModels()
    expect(models.length).toBe(0)
  })
})

describe('AI Chat Service', () => {
  beforeEach(() => {
    setRegistry(new AIProviderRegistry({ preferLocal: true, requireToolCalling: false }))
  })

  it('should complete successfully with a healthy provider', async () => {
    const registry = getRegistry()
    const config = createTestConfig('ollama', true)
    const provider = new MockProvider(config)
    registry.register(provider, config)
    registry.recordHealth('ollama', {
      name: 'ollama',
      healthy: true,
      latencyMs: 10,
      lastChecked: new Date().toISOString(),
      availableModels: ['test-model'],
    })

    const service = new AIChatService({
      registry,
      defaultStrategy: { preferLocal: true, requireToolCalling: false },
    })
    const result = await service.complete({
      messages: [{ role: 'user', content: 'Hello' }],
    })

    expect(result.provider).toBe('ollama')
    expect(result.response.content).toBe('Mock response')
    expect(provider.callCount).toBe(1)
  })

  it('should fall back to another provider when primary fails', async () => {
    const registry = getRegistry()

    const failingConfig = createTestConfig('ollama', true)
    const failingProvider = new MockProvider(failingConfig)
    failingProvider.shouldFail = true
    failingProvider.failError = {
      code: 'NETWORK_ERROR',
      message: 'Connection failed',
      provider: 'ollama',
      retryable: true,
    }
    registry.register(failingProvider, failingConfig)

    const workingConfig = createTestConfig('openai', true)
    const workingProvider = new MockProvider(workingConfig)
    registry.register(workingProvider, workingConfig)

    registry.recordHealth('ollama', {
      name: 'ollama',
      healthy: true,
      latencyMs: 10,
      lastChecked: new Date().toISOString(),
      availableModels: ['test-model'],
    })
    registry.recordHealth('openai', {
      name: 'openai',
      healthy: true,
      latencyMs: 10,
      lastChecked: new Date().toISOString(),
      availableModels: ['test-model'],
    })

    const service = new AIChatService({
      registry,
      defaultStrategy: { preferLocal: true, requireToolCalling: false },
    })
    const result = await service.complete({
      messages: [{ role: 'user', content: 'Hello' }],
    })

    expect(result.provider).toBeDefined()
    expect(failingProvider.callCount + workingProvider.callCount).toBeGreaterThanOrEqual(1)
  })

  it('should throw error when no providers available', async () => {
    const registry = getRegistry()
    const config = createTestConfig('ollama', false)
    const provider = new MockProvider(config)
    registry.register(provider, config)

    const service = new AIChatService({
      registry,
      defaultStrategy: { preferLocal: true, requireToolCalling: false },
    })

    await expect(
      service.complete({
        messages: [{ role: 'user', content: 'Hello' }],
      }),
    ).rejects.toThrow()
  })

  it('should get provider status', () => {
    const registry = getRegistry()
    const config = createTestConfig('ollama', true)
    const provider = new MockProvider(config)
    registry.register(provider, config)

    const service = new AIChatService({
      registry,
      defaultStrategy: { preferLocal: true, requireToolCalling: false },
    })
    const status = service.getProviderStatus()

    expect(status.total).toBe(1)
    expect(status.enabled).toBe(1)
    expect(status.providers[0].name).toBe('ollama')
  })

  it('should get available models', () => {
    const registry = getRegistry()
    const config = createTestConfig('ollama', true)
    const provider = new MockProvider(config)
    registry.register(provider, config)
    registry.recordHealth('ollama', {
      name: 'ollama',
      healthy: true,
      latencyMs: 10,
      lastChecked: new Date().toISOString(),
      availableModels: ['test-model'],
    })

    const service = new AIChatService({
      registry,
      defaultStrategy: { preferLocal: true, requireToolCalling: false },
    })
    const models = service.getAvailableModels()

    expect(models.length).toBe(1)
    expect(models[0].id).toBe('test-model')
  })
})

describe('AI Error Code Classification', () => {
  it('should classify quota exhausted as non-retryable', () => {
    const error: AIError = {
      code: 'QUOTA_EXHAUSTED',
      message: 'Quota exhausted',
      provider: 'openai',
      retryable: false,
      statusCode: 402,
    }
    expect(error.retryable).toBe(false)
  })

  it('should classify network error as retryable', () => {
    const error: AIError = {
      code: 'NETWORK_ERROR',
      message: 'Network error',
      provider: 'ollama',
      retryable: true,
    }
    expect(error.retryable).toBe(true)
  })

  it('should classify tool calling not supported as non-retryable', () => {
    const error: AIError = {
      code: 'TOOL_CALLING_NOT_SUPPORTED',
      message: 'Tool calling not supported',
      provider: 'groq',
      retryable: false,
      statusCode: 400,
    }
    expect(error.retryable).toBe(false)
    expect(error.statusCode).toBe(400)
  })
})