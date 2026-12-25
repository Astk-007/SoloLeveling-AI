// AI Chat Module Types - SYSTEM: ASCENSION
// Pure TypeScript types for the AI chat domain module.

import { AIProviderName, AIError } from '@/lib/ai-provider/types'

export interface ChatSession {
  id: string
  userId: string
  title: string
  messages: ChatMessage[]
  createdAt: string
  updatedAt: string
}

export interface ChatMessage {
  id: string
  role: 'system' | 'user' | 'assistant' | 'tool'
  content: string
  toolCalls?: ChatToolCall[]
  createdAt: string
}

export interface ChatToolCall {
  id: string
  name: string
  arguments: Record<string, unknown>
}

export interface ChatCompletionRequest {
  sessionId: string
  userId: string
  message: string
  model?: string
  temperature?: number
  maxTokens?: number
  useTools?: boolean
}

export interface ChatCompletionResult {
  content: string
  model: string
  provider: AIProviderName
  toolCalls?: ChatToolCall[]
  error?: AIError
}

export interface ChatProviderStatus {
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
}