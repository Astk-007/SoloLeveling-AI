// AI Provider Initialization - SYSTEM: ASCENSION
// Server-only. Loads providers from environment variables and
// registers them with the global registry.

import { AIProviderName } from './types'
import { AIProviderRegistry, getRegistry, setRegistry } from './registry'

export { AIProviderRegistry, getRegistry, setRegistry }
import { OllamaProvider, createOllamaConfig } from './providers/ollama'
import { OpenAIProvider, createOpenAIConfig } from './providers/openai'
import { GroqProvider, createGroqConfig } from './providers/groq'
import { DeepSeekProvider, createDeepSeekConfig } from './providers/deepseek'
import { ProviderSelectionStrategy } from './types'

export function initializeProviders(
  strategy: ProviderSelectionStrategy = { preferLocal: true, requireToolCalling: false },
): AIProviderRegistry {
  const registry = new AIProviderRegistry(strategy)

  // Ollama - always available as local option (no API key needed)
  const ollamaConfig = createOllamaConfig(
    process.env.OLLAMA_BASE_URL ?? 'http://localhost:11434',
    process.env.OLLAMA_ENABLED !== 'false', // enabled by default
    process.env.OLLAMA_DEFAULT_MODEL ?? 'llama3.2',
  )
  registry.register(new OllamaProvider(ollamaConfig), ollamaConfig)

  // OpenAI - optional, requires API key
  if (process.env.OPENAI_API_KEY) {
    const openaiConfig = createOpenAIConfig(
      process.env.OPENAI_API_KEY,
      process.env.OPENAI_BASE_URL ?? 'https://api.openai.com/v1',
      process.env.OPENAI_ENABLED === 'true',
      process.env.OPENAI_DEFAULT_MODEL ?? 'gpt-4o-mini',
    )
    registry.register(new OpenAIProvider(openaiConfig), openaiConfig)
  }

  // Groq - optional, requires API key
  if (process.env.GROQ_API_KEY) {
    const groqConfig = createGroqConfig(
      process.env.GROQ_API_KEY,
      process.env.GROQ_BASE_URL ?? 'https://api.groq.com/openai/v1',
      process.env.GROQ_ENABLED === 'true',
      process.env.GROQ_DEFAULT_MODEL ?? 'llama-3.1-8b-instant',
    )
    registry.register(new GroqProvider(groqConfig), groqConfig)
  }

  // DeepSeek - optional, requires API key
  if (process.env.DEEPSEEK_API_KEY) {
    const deepseekConfig = createDeepSeekConfig(
      process.env.DEEPSEEK_API_KEY,
      process.env.DEEPSEEK_BASE_URL ?? 'https://api.deepseek.com/v1',
      process.env.DEEPSEEK_ENABLED === 'true',
      process.env.DEEPSEEK_DEFAULT_MODEL ?? 'deepseek-chat',
    )
    registry.register(new DeepSeekProvider(deepseekConfig), deepseekConfig)
  }

  return registry
}

export function getProviderStatus(): {
  total: number
  enabled: number
  healthy: number
  providers: Array<{
    name: string
    enabled: boolean
    healthy: boolean
    models: number
    hasApiKey: boolean
  }>
} {
  const registry = getRegistry()
  const all = registry.getAll()
  const healthMap = new Map<string, { healthy: boolean; latencyMs?: number; lastChecked: string; error?: string; availableModels: string[] }>(
    registry.getAllHealth().map((h: { name: string; healthy: boolean; latencyMs?: number; lastChecked: string; error?: string; availableModels: string[] }) => [h.name, h])
  )

  const providers = all.map((name) => {
    const config = registry.getConfig(name as AIProviderName)!
    const health = healthMap.get(name)
    return {
      name,
      enabled: config.enabled,
      healthy: health?.healthy ?? false,
      models: config.models.length,
      hasApiKey: Boolean(config.apiKey),
    }
  })

  return {
    total: providers.length,
    enabled: providers.filter((p) => p.enabled).length,
    healthy: providers.filter((p) => p.healthy).length,
    providers,
  }
}