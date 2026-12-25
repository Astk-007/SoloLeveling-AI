// AI Provider Registry & Manager - SYSTEM: ASCENSION
// Server-only. Manages multiple AI providers with health checks,
// intelligent selection, automatic fallback, and model capability detection.

import {
  AIProviderName,
  AIError,
  ProviderConfig,
  ProviderHealth,
  AIModel,
  ProviderSelectionStrategy,
} from './types'
import { AIProvider } from './provider-base'

export interface ProviderRegistryEntry {
  provider: AIProvider
  config: ProviderConfig
  health: ProviderHealth | null
  failureCount: number
  lastFailure: string | null
}

export class AIProviderRegistry {
  private providers: Map<AIProviderName, ProviderRegistryEntry> = new Map()
  private defaultStrategy: ProviderSelectionStrategy

  constructor(strategy: ProviderSelectionStrategy) {
    this.defaultStrategy = strategy
  }

  register(provider: AIProvider, config: ProviderConfig): void {
    this.providers.set(config.name, {
      provider,
      config,
      health: null,
      failureCount: 0,
      lastFailure: null,
    })
  }

  getAll(): AIProviderName[] {
    return Array.from(this.providers.keys())
  }

  get(name: AIProviderName): AIProvider | null {
    const entry = this.providers.get(name)
    return entry ? entry.provider : null
  }

  getConfig(name: AIProviderName): ProviderConfig | null {
    const entry = this.providers.get(name)
    return entry ? entry.config : null
  }

  isEnabled(name: AIProviderName): boolean {
    const entry = this.providers.get(name)
    return entry ? entry.config.enabled : false
  }

  getAllHealth(): ProviderHealth[] {
    const results: ProviderHealth[] = []
    Array.from(this.providers.entries()).forEach(([name, entry]) => {
      results.push({
        name,
        healthy: entry.health?.healthy ?? false,
        latencyMs: entry.health?.latencyMs,
        lastChecked: entry.health?.lastChecked ?? new Date(0).toISOString(),
        error: entry.health?.error,
        availableModels: entry.health?.availableModels ?? [],
      })
    })
    return results
  }

  getHealth(name: AIProviderName): ProviderHealth | null {
    const entry = this.providers.get(name)
    return entry ? entry.health : null
  }

  recordHealth(name: AIProviderName, health: ProviderHealth): void {
    const entry = this.providers.get(name)
    if (entry) {
      entry.health = health
      entry.failureCount = 0
      entry.lastFailure = null
    }
  }

  recordFailure(name: AIProviderName, error: AIError): void {
    const entry = this.providers.get(name)
    if (entry) {
      entry.failureCount += 1
      entry.lastFailure = new Date().toISOString()
      entry.health = {
        name,
        healthy: false,
        lastChecked: new Date().toISOString(),
        error: error.message,
        availableModels: [],
      }
    }
  }

  recordSuccess(name: AIProviderName): void {
    const entry = this.providers.get(name)
    if (entry) {
      entry.failureCount = 0
    }
  }

  selectProvider(
    strategy: ProviderSelectionStrategy = this.defaultStrategy,
    requiredModel?: string,
  ): { provider: AIProvider; model: string } | null {
    const candidates: Array<{
      name: AIProviderName
      provider: AIProvider
      config: ProviderConfig
      health: ProviderHealth | null
      score: number
    }> = []

    for (const [name, entry] of Array.from(this.providers.entries())) {
      if (!entry.config.enabled) continue
      if (entry.failureCount >= 3) continue

      const health = entry.health
      if (!health?.healthy && strategy.preferLocal) continue

      let score = 0

      if (strategy.preferLocal && name === 'ollama') {
        score += 100
      }

      score += Math.max(0, 10 - entry.failureCount) * 10

      if (health?.latencyMs) {
        score += Math.max(0, 1000 - health.latencyMs) / 100
      }

      let modelId = requiredModel || entry.config.defaultModel
      if (!modelId && entry.config.models.length > 0) {
        modelId = entry.config.models[0].id
      }

      if (modelId) {
        const model = entry.config.models.find((m: AIModel) => m.id === modelId)
        if (!model) continue

        if (strategy.requireToolCalling && !model.capabilities.toolCalling) {
          continue
        }

        score += model.capabilities.contextWindow / 10000
      }

      candidates.push({
        name,
        provider: entry.provider,
        config: entry.config,
        health,
        score,
      })
    }

    if (candidates.length === 0) return null

    candidates.sort((a, b) => b.score - a.score)

    const best = candidates[0]
    const modelId = requiredModel || best.config.defaultModel || best.config.models[0]?.id

    if (!modelId) return null

    return { provider: best.provider, model: modelId }
  }

  getAvailableModels(): AIModel[] {
    const models: AIModel[] = []
    Array.from(this.providers.entries()).forEach(([ , entry]) => {
      if (entry.config.enabled && entry.health?.healthy) {
        models.push(...entry.config.models)
      }
    })
    return models
  }

  getProviderModels(name: AIProviderName): AIModel[] {
    const entry = this.providers.get(name)
    return entry ? entry.config.models : []
  }
}

// Global registry instance (lazy-initialized)
let globalRegistry: AIProviderRegistry | null = null

export function getRegistry(): AIProviderRegistry {
  if (!globalRegistry) {
    globalRegistry = new AIProviderRegistry({
      preferLocal: true,
      requireToolCalling: false,
    })
  }
  return globalRegistry
}

export function setRegistry(registry: AIProviderRegistry): void {
  globalRegistry = registry
}