// AI Provider Types - SYSTEM: ASCENSION
// Server-only types. Never expose API keys or provider config to client.

import { z } from 'zod'

export type AIProviderName = 'ollama' | 'openai' | 'groq' | 'deepseek'

export const AIProviderNameSchema = z.enum(['ollama', 'openai', 'groq', 'deepseek'])
export type AIProviderNameType = z.infer<typeof AIProviderNameSchema>

export interface ModelCapability {
  toolCalling: boolean
  maxTokens: number
  contextWindow: number
  supportsSystemPrompt: boolean
  supportsStreaming: boolean
}

export interface AIModel {
  id: string
  name: string
  provider: AIProviderName
  capabilities: ModelCapability
  default?: boolean
}

export const ModelCapabilitySchema = z.object({
  toolCalling: z.boolean(),
  maxTokens: z.number().int().positive(),
  contextWindow: z.number().int().positive(),
  supportsSystemPrompt: z.boolean(),
  supportsStreaming: z.boolean(),
})

export const AIModelSchema = z.object({
  id: z.string(),
  name: z.string(),
  provider: AIProviderNameSchema,
  capabilities: ModelCapabilitySchema,
  default: z.boolean().optional(),
})

export interface ProviderConfig {
  name: AIProviderName
  enabled: boolean
  apiKey?: string
  baseUrl?: string
  defaultModel?: string
  timeoutMs?: number
  maxRetries?: number
  models: AIModel[]
}

export const ProviderConfigSchema = z.object({
  name: AIProviderNameSchema,
  enabled: z.boolean(),
  apiKey: z.string().optional(),
  baseUrl: z.string().url().optional(),
  defaultModel: z.string().optional(),
  timeoutMs: z.number().int().positive().optional(),
  maxRetries: z.number().int().nonnegative().optional(),
  models: z.array(AIModelSchema),
})

export interface ProviderHealth {
  name: AIProviderName
  healthy: boolean
  latencyMs?: number
  lastChecked: string
  error?: string
  availableModels: string[]
}

export const ProviderHealthSchema = z.object({
  name: AIProviderNameSchema,
  healthy: z.boolean(),
  latencyMs: z.number().int().nonnegative().optional(),
  lastChecked: z.string().datetime(),
  error: z.string().optional(),
  availableModels: z.array(z.string()),
})

export interface AIMessage {
  role: 'system' | 'user' | 'assistant' | 'tool'
  content: string
  toolCalls?: AIToolCall[]
}

export const AIMessageSchema = z.object({
  role: z.enum(['system', 'user', 'assistant', 'tool']),
  content: z.string(),
  toolCalls: z.array(z.object({
    id: z.string(),
    name: z.string(),
    arguments: z.record(z.string(), z.unknown()),
  })).optional(),
})

export interface AITool {
  name: string
  description: string
  parameters: Record<string, unknown>
}

export const AIToolSchema = z.object({
  name: z.string(),
  description: z.string(),
  parameters: z.record(z.string(), z.unknown()),
})

export interface AIToolCall {
  id: string
  name: string
  arguments: Record<string, unknown>
}

export const AIToolCallSchema = z.object({
  id: z.string(),
  name: z.string(),
  arguments: z.record(z.string(), z.unknown()),
})

export interface AIRequest {
  messages: AIMessage[]
  model?: string
  temperature?: number
  maxTokens?: number
  stream?: boolean
  tools?: AITool[]
  toolChoice?: 'none' | 'required' | 'auto'
}

export const AIRequestSchema = z.object({
  messages: z.array(AIMessageSchema),
  model: z.string().optional(),
  temperature: z.number().min(0).max(2).optional(),
  maxTokens: z.number().int().positive().optional(),
  stream: z.boolean().optional(),
  tools: z.array(AIToolSchema).optional(),
  toolChoice: z.enum(['none', 'required', 'auto']).optional(),
})

export interface AIResponse {
  content: string
  model: string
  provider: AIProviderName
  toolCalls?: AIToolCall[]
  usage?: {
    promptTokens: number
    completionTokens: number
    totalTokens: number
  }
}

export const AIResponseSchema = z.object({
  content: z.string(),
  model: z.string(),
  provider: AIProviderNameSchema,
  toolCalls: z.array(AIToolCallSchema).optional(),
  usage: z.object({
    promptTokens: z.number().int().nonnegative(),
    completionTokens: z.number().int().nonnegative(),
    totalTokens: z.number().int().nonnegative(),
  }).optional(),
})

export type AIErrorCode =
  | 'QUOTA_EXHAUSTED'
  | 'INSUFFICIENT_BALANCE'
  | 'TOOL_CALLING_NOT_SUPPORTED'
  | 'RATE_LIMITED'
  | 'TIMEOUT'
  | 'NETWORK_ERROR'
  | 'INVALID_REQUEST'
  | 'PROVIDER_UNAVAILABLE'
  | 'UNKNOWN'

export interface AIError {
  code: AIErrorCode
  message: string
  provider: AIProviderName
  retryable: boolean
  statusCode?: number
  originalError?: string
}

export const AIErrorSchema = z.object({
  code: z.enum([
    'QUOTA_EXHAUSTED',
    'INSUFFICIENT_BALANCE',
    'TOOL_CALLING_NOT_SUPPORTED',
    'RATE_LIMITED',
    'TIMEOUT',
    'NETWORK_ERROR',
    'INVALID_REQUEST',
    'PROVIDER_UNAVAILABLE',
    'UNKNOWN',
  ]),
  message: z.string(),
  provider: AIProviderNameSchema,
  retryable: z.boolean(),
  statusCode: z.number().int().nonnegative().optional(),
  originalError: z.string().optional(),
})

export interface ProviderSelectionStrategy {
  preferLocal: boolean
  requireToolCalling: boolean
  maxCost?: 'free' | 'low' | 'any'
}

export const ProviderSelectionStrategySchema = z.object({
  preferLocal: z.boolean(),
  requireToolCalling: z.boolean(),
  maxCost: z.enum(['free', 'low', 'any']).optional(),
})