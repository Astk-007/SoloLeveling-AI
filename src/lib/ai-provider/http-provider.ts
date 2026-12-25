// HTTP-based AI Provider Base - SYSTEM: ASCENSION
// Server-only. Handles HTTP requests, retries, timeouts, and error mapping.

import { AIProvider } from './provider-base'
import {
  AIResponse,
  ProviderConfig,
} from './types'

const DEFAULT_TIMEOUT_MS = 30000
const DEFAULT_MAX_RETRIES = 3
const RETRY_DELAY_MS = 1000

export abstract class HTTPAIProvider extends AIProvider {
  protected readonly timeoutMs: number
  protected readonly maxRetries: number

  constructor(config: ProviderConfig) {
    super(config)
    this.timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS
    this.maxRetries = config.maxRetries ?? DEFAULT_MAX_RETRIES
  }

  /** Make an HTTP request with retry and timeout handling */
  protected async fetchWithRetry(
    url: string,
    options: RequestInit,
    attempt = 0,
  ): Promise<Response> {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), this.timeoutMs)

    try {
      const response = await fetch(url, {
        ...options,
        signal: controller.signal,
      })
      clearTimeout(timeoutId)
      return response
    } catch (error) {
      clearTimeout(timeoutId)

      if (error instanceof Error && error.name === 'AbortError') {
        if (attempt < this.maxRetries) {
          await this.sleep(RETRY_DELAY_MS * (attempt + 1))
          return this.fetchWithRetry(url, options, attempt + 1)
        }
        throw this.createError(
          'TIMEOUT',
          `Request timed out after ${this.timeoutMs}ms`,
          undefined,
          error.message,
        )
      }

      if (attempt < this.maxRetries && this.isNetworkError(error)) {
        await this.sleep(RETRY_DELAY_MS * (attempt + 1))
        return this.fetchWithRetry(url, options, attempt + 1)
      }

      throw this.createError(
        'NETWORK_ERROR',
        'Network error contacting AI provider',
        undefined,
        error instanceof Error ? error.message : String(error),
      )
    }
  }

  protected sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms))
  }

  protected isNetworkError(error: unknown): boolean {
    if (error instanceof TypeError) {
      return error.message.includes('fetch') || error.message.includes('network')
    }
    return false
  }

  /** Parse a response body as text with error handling */
  protected async responseText(response: Response): Promise<string> {
    try {
      return await response.text()
    } catch {
      return ''
    }
  }

  /** Handle HTTP response: throw AIError on non-OK, return text on OK */
  protected async handleResponse(response: Response): Promise<string> {
    if (!response.ok) {
      const body = await this.responseText(response)
      throw AIProvider.mapStatusToErrorCode(response.status, this.name, body)
    }
    return this.responseText(response)
  }

  /** Build a standard AIResponse from raw content */
  protected buildResponse(
    content: string,
    model: string,
    usage?: { promptTokens: number; completionTokens: number; totalTokens: number },
  ): AIResponse {
    return {
      content,
      model,
      provider: this.name,
      usage,
    }
  }
}