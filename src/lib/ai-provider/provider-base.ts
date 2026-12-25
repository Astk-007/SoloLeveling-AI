// Base AI Provider Interface - SYSTEM: ASCENSION
// Server-only. All providers must implement this interface.

import {
  AIProviderName,
  AIRequest,
  AIResponse,
  AIError,
  AIErrorCode,
  ProviderConfig,
  AIModel,
} from './types'

export abstract class AIProvider {
  abstract readonly name: AIProviderName
  readonly config: ProviderConfig
  abstract readonly models: AIModel[]

  constructor(config: ProviderConfig) {
    this.config = config
  }

  /** Check if this provider supports tool calling for a given model */
  supportsToolCalling(modelId?: string): boolean {
    if (!modelId) return false
    const model = this.models.find((m) => m.id === modelId)
    return model?.capabilities.toolCalling ?? false
  }

  /** Get available models for this provider */
  getModels(): AIModel[] {
    return this.config.models
  }

  /** Check if provider is enabled */
  isEnabled(): boolean {
    return this.config.enabled
  }

  /** Abstract method to complete a chat request */
  abstract complete(request: AIRequest): Promise<AIResponse>

  /** Abstract method to check provider health */
  abstract healthCheck(): Promise<{
    healthy: boolean
    latencyMs?: number
    error?: string
    availableModels: string[]
  }>

  /** Create a standardized AI error */
  protected createError(
    code: AIErrorCode,
    message: string,
    statusCode?: number,
    originalError?: string,
  ): AIError {
    return {
      code,
      message,
      provider: this.name,
      retryable: this.isRetryable(code),
      statusCode,
      originalError,
    }
  }

  /** Determine if an error code is retryable */
  protected isRetryable(code: AIErrorCode): boolean {
    const retryableCodes: AIErrorCode[] = [
      'RATE_LIMITED',
      'TIMEOUT',
      'NETWORK_ERROR',
      'PROVIDER_UNAVAILABLE',
    ]
    return retryableCodes.includes(code)
  }

  /** Map an HTTP status code to an AI error code */
  protected static mapStatusToErrorCode(
    status: number,
    provider: AIProviderName,
    body?: string,
  ): AIError {
    // Check for quota/billing errors in body
    if (body && /credit_balance_exhausted|insufficient_balance|quota/i.test(body)) {
      if (/insufficient_balance/i.test(body)) {
        return {
          code: 'INSUFFICIENT_BALANCE',
          message: 'Insufficient account balance for this provider',
          provider,
          retryable: false,
          statusCode: status,
          originalError: body,
        }
      }
      return {
        code: 'QUOTA_EXHAUSTED',
        message: 'Provider quota exhausted',
        provider,
        retryable: false,
        statusCode: status,
        originalError: body,
      }
    }

    switch (status) {
      case 400:
        // Groq returns 400 when tool calling is not supported
        if (/tool calling|tool_choice|not supported/i.test(body || '')) {
          return {
            code: 'TOOL_CALLING_NOT_SUPPORTED',
            message: 'Tool calling is not supported with this model',
            provider,
            retryable: false,
            statusCode: status,
            originalError: body,
          }
        }
        return {
          code: 'INVALID_REQUEST',
          message: 'Invalid request to AI provider',
          provider,
          retryable: false,
          statusCode: status,
          originalError: body,
        }
      case 401:
        return {
          code: 'QUOTA_EXHAUSTED',
          message: 'Authentication failed - check API key',
          provider,
          retryable: false,
          statusCode: status,
          originalError: body,
        }
      case 402:
        return {
          code: 'INSUFFICIENT_BALANCE',
          message: 'Insufficient balance - account requires payment',
          provider,
          retryable: false,
          statusCode: status,
          originalError: body,
        }
      case 429:
        return {
          code: 'RATE_LIMITED',
          message: 'Rate limited by AI provider',
          provider,
          retryable: true,
          statusCode: status,
          originalError: body,
        }
      case 502:
      case 503:
      case 504:
        return {
          code: 'PROVIDER_UNAVAILABLE',
          message: 'AI provider temporarily unavailable',
          provider,
          retryable: true,
          statusCode: status,
          originalError: body,
        }
      case 408:
        return {
          code: 'TIMEOUT',
          message: 'Request to AI provider timed out',
          provider,
          retryable: true,
          statusCode: status,
          originalError: body,
        }
      default:
        return {
          code: 'UNKNOWN',
          message: `Unexpected error from AI provider (status ${status})`,
          provider,
          retryable: status >= 500,
          statusCode: status,
          originalError: body,
        }
    }
  }
}