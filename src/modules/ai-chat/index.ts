// AI Chat Module - SYSTEM: ASCENSION
export { AIChatService, DEFAULT_SYSTEM_PROMPT } from './service'
export type {
  ChatSession,
  ChatMessage,
  ChatToolCall,
  ChatCompletionRequest,
  ChatCompletionResult,
  ChatProviderStatus,
} from './types'

export const AIChatModule = {
  name: 'ai-chat',
  version: '0.2.0',
}