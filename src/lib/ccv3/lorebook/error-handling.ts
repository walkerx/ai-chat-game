/**
 * Lorebook Error Handling
 * 
 * Comprehensive error handling for the lorebook system.
 * Provides graceful degradation, error recovery, and detailed logging.
 */

import pino from 'pino'
import {
  LorebookError,
  DecoratorParseError,
  MatchingError,
  TokenBudgetError,
  ParseError,
  ParseWarning
} from './types'

// Configure logger
const logger = pino({
  name: 'ccv3-lorebook-errors',
  level: process.env.LOG_LEVEL || 'info'
})

/**
 * Error context for debugging
 */
export interface ErrorContext {
  operation: string
  entryId?: string | number
  entryName?: string
  component?: string
  metadata?: Record<string, unknown>
}

/**
 * Error recovery strategy
 */
export interface ErrorRecoveryStrategy {
  name: string
  canRecover: (error: Error) => boolean
  recover: (error: Error, context: ErrorContext) => Promise<unknown>
  maxRetries?: number
  retryDelay?: number
}

/**
 * Decorator error handler
 */
export class DecoratorErrorHandler {
  private strategies: Map<string, ErrorRecoveryStrategy> = new Map()

  constructor() {
    this.registerDefaultStrategies()
  }

  /**
   * Handle decorator parsing error
   */
  async handleParseError(
    error: Error,
    content: string,
    context: ErrorContext
  ): Promise<{ decorators: Map<string, any>; warnings: string[] }> {
    logger.error(
      { error: error.message, context },
      'Decorator parse error'
    )

    // Return empty decorators and warning
    return {
      decorators: new Map(),
      warnings: [`Failed to parse decorators: ${error.message}`]
    }
  }

  /**
   * Handle decorator validation error
   */
  async handleValidationError(
    error: Error,
    decorator: { name: string; value: unknown },
    context: ErrorContext
  ): Promise<{ valid: boolean; value: unknown }> {
    logger.warn(
      { 
        decorator: decorator.name, 
        value: decorator.value, 
        error: error.message,
        context 
      },
      'Decorator validation error'
    )

    // Return invalid with sanitized value
    return {
      valid: false,
      value: this.sanitizeValue(decorator.value)
    }
  }

  /**
   * Register a recovery strategy
   */
  registerStrategy(strategy: ErrorRecoveryStrategy): void {
    this.strategies.set(strategy.name, strategy)
    logger.debug({ strategy: strategy.name }, 'Registered error recovery strategy')
  }

  /**
   * Apply recovery strategy
   */
  private async applyRecovery(
    error: Error,
    context: ErrorContext
  ): Promise<unknown> {
    for (const strategy of this.strategies.values()) {
      if (strategy.canRecover(error)) {
        logger.info(
          { strategy: strategy.name, context },
          'Applying error recovery strategy'
        )

        return await strategy.recover(error, context)
      }
    }

    logger.error(
      { error: error.message, context },
      'No recovery strategy found for error'
    )

    throw error
  }

  /**
   * Sanitize value to prevent issues
   */
  private sanitizeValue(value: unknown): unknown {
    if (typeof value === 'string') {
      return value.substring(0, 1000) // Limit length
    }
    if (typeof value === 'number') {
      return isNaN(value) ? 0 : value
    }
    if (typeof value === 'boolean') {
      return value
    }
    return null
  }

  /**
   * Register default recovery strategies
   */
  private registerDefaultStrategies(): void {
    // Strategy: Skip invalid decorator
    this.registerStrategy({
      name: 'skip_decorator',
      canRecover: (error) => error.message.includes('Invalid decorator'),
      recover: async (error, context) => {
        logger.warn({ context }, 'Skipping invalid decorator')
        return null
      }
    })

    // Strategy: Use default value
    this.registerStrategy({
      name: 'use_default',
      canRecover: (error) => error.message.includes('Required decorator value'),
      recover: async (error, context) => {
        logger.warn({ context }, 'Using default value for required decorator')
        return null
      }
    })

    // Strategy: Continue with parsing
    this.registerStrategy({
      name: 'continue_parsing',
      canRecover: (error) => error.message.includes('Malformed'),
      recover: async (error, context) => {
        logger.warn({ context }, 'Continuing parsing despite malformed decorator')
        return null
      }
    })
  }
}

/**
 * Matching error handler
 */
export class MatchingErrorHandler {
  private errorCounts: Map<string, number> = new Map()
  private maxErrors: number = 10

  /**
   * Handle matching error
   */
  async handleMatchingError(
    error: Error,
    entry: { id?: string | number; name?: string; content: string },
    context: ErrorContext
  ): Promise<{ matches: boolean; score: number; reason: string }> {
    const errorKey = entry.id?.toString() || entry.name || 'unknown'
    const count = (this.errorCounts.get(errorKey) || 0) + 1
    this.errorCounts.set(errorKey, count)

    logger.error(
      {
        error: error.message,
        entryId: entry.id,
        entryName: entry.name,
        errorCount: count,
        context
      },
      'Lorebook matching error'
    )

    // Check if too many errors
    if (count > this.maxErrors) {
      logger.error(
        { entryId: entry.id, errorCount: count },
        'Too many matching errors for entry, disabling'
      )

      return {
        matches: false,
        score: 0,
        reason: `Disabled due to ${count} errors`
      }
    }

    // Return safe fallback
    return {
      matches: false,
      score: 0,
      reason: `Error during matching: ${error.message}`
    }
  }

  /**
   * Handle regex error
   */
  async handleRegexError(
    error: Error,
    pattern: string,
    context: ErrorContext
  ): Promise<{ matches: boolean; score: number; reason: string }> {
    logger.error(
      { pattern, error: error.message, context },
      'Invalid regex pattern in lorebook entry'
    )

    return {
      matches: false,
      score: 0,
      reason: `Invalid regex pattern: ${error.message}`
    }
  }

  /**
   * Get error statistics
   */
  getErrorStats(): Record<string, number> {
    return Object.fromEntries(this.errorCounts)
  }

  /**
   * Reset error counts
   */
  reset(): void {
    this.errorCounts.clear()
  }
}

/**
 * Token budget error handler
 */
export class TokenBudgetErrorHandler {
  /**
   * Handle token budget exceeded
   */
  async handleBudgetExceeded(
    totalTokens: number,
    budget: number,
    entries: Array<{ id?: string | number; name?: string }>
  ): Promise<{ fittedEntries: Array<{ id?: string | number; name?: string }>; trimmed: boolean }> {
    logger.warn(
      { totalTokens, budget, entryCount: entries.length },
      'Token budget exceeded, trimming entries'
    )

    // Sort entries by priority and trim
    const sorted = [...entries].sort((a, b) => {
      const aPriority = (a as any).priority || 0
      const bPriority = (b as any).priority || 0
      return bPriority - aPriority
    })

    const fittedEntries: Array<{ id?: string | number; name?: string }> = []
    let usedTokens = 0

    for (const entry of sorted) {
      const entryTokens = this.estimateEntryTokens(entry as any)
      if (usedTokens + entryTokens <= budget) {
        fittedEntries.push(entry)
        usedTokens += entryTokens
      } else {
        break
      }
    }

    logger.info(
      { 
        fittedCount: fittedEntries.length, 
        totalCount: entries.length,
        usedTokens,
        budget
      },
      'Trimmed entries to fit budget'
    )

    return {
      fittedEntries,
      trimmed: fittedEntries.length < entries.length
    }
  }

  /**
   * Estimate tokens for an entry
   */
  private estimateEntryTokens(entry: { content: string }): number {
    const words = entry.content.split(/\s+/).length
    return Math.ceil(words * 1.3)
  }

  /**
   * Handle token calculation error
   */
  async handleTokenCalculationError(
    error: Error,
    entry: { id?: string | number; content: string },
    context: ErrorContext
  ): Promise<number> {
    logger.error(
      { entryId: entry.id, error: error.message, context },
      'Token calculation error'
    )

    // Return conservative estimate
    return 100
  }
}

/**
 * Comprehensive lorebook error handler
 */
export class LorebookErrorHandler {
  private decoratorHandler: DecoratorErrorHandler
  private matchingHandler: MatchingErrorHandler
  private tokenBudgetHandler: TokenBudgetErrorHandler

  constructor() {
    this.decoratorHandler = new DecoratorErrorHandler()
    this.matchingHandler = new MatchingErrorHandler()
    this.tokenBudgetHandler = new TokenBudgetErrorHandler()
  }

  /**
   * Handle any lorebook error with graceful degradation
   */
  async handleError(
    error: Error,
    context: ErrorContext
  ): Promise<unknown> {
    logger.error(
      { error: error.message, stack: error.stack, context },
      'Lorebook system error'
    )

    // Route to specific handler based on error type
    if (error instanceof DecoratorParseError) {
      return this.decoratorHandler.handleParseError(
        error,
        error.message,
        context
      )
    }

    if (error instanceof MatchingError) {
      return this.matchingHandler.handleMatchingError(
        error,
        { id: error.entryId, content: '' },
        context
      )
    }

    if (error instanceof TokenBudgetError) {
      throw error // Token budget errors should be handled at a higher level
    }

    // Generic error handling
    logger.error(
      { error: error.message, context },
      'Unhandled lorebook error'
    )

    // Return safe fallback
    return null
  }

  /**
   * Get all error handlers
   */
  getHandlers() {
    return {
      decorator: this.decoratorHandler,
      matching: this.matchingHandler,
      tokenBudget: this.tokenBudgetHandler
    }
  }

  /**
   * Get error statistics
   */
  getStats() {
    return {
      matching: this.matchingHandler.getErrorStats(),
      decorator: {}, // Add if decorator handler tracks stats
      tokenBudget: {} // Add if token budget handler tracks stats
    }
  }
}

/**
 * Create a lorebook error handler instance
 */
export function createLorebookErrorHandler(): LorebookErrorHandler {
  return new LorebookErrorHandler()
}

/**
 * Wrap an async operation with error handling
 */
export async function withErrorHandling<T>(
  operation: () => Promise<T>,
  context: ErrorContext,
  errorHandler: LorebookErrorHandler,
  fallback?: T
): Promise<T> {
  try {
    return await operation()
  } catch (error) {
    if (error instanceof Error) {
      const result = await errorHandler.handleError(error, context)
      if (fallback !== undefined && result !== undefined) {
        return result as T
      }
    }
    throw error
  }
}
