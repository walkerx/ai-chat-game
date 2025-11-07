/**
 * Token Budget Calculator
 * 
 * Calculates and manages token budgets for lorebook entries.
 * Implements priority-based eviction when budget is exceeded.
 */

import pino from 'pino'
import {
  LorebookEntry,
  MatchingContext,
  MatchingResult,
  TokenBudgetCalculator,
  TokenBudgetStrategy,
  TokenBudgetError
} from './types'

// Configure logger
const logger = pino({
  name: 'ccv3-token-budget',
  level: process.env.LOG_LEVEL || 'info'
})

/**
 * Priority-based token budget strategy
 * Prioritizes entries by score, then by priority field
 */
export class PriorityTokenBudgetStrategy implements TokenBudgetStrategy {
  name = 'priority'

  async fit(
    results: MatchingResult[],
    budget: number
  ): Promise<MatchingResult[]> {
    // Sort by score (descending), then by priority, then by insertion_order
    const sorted = [...results].sort((a, b) => {
      // First sort by score
      if (b.score !== a.score) {
        return b.score - a.score
      }

      // Then by priority (if available)
      const aPriority = a.entry.priority || 0
      const bPriority = b.entry.priority || 0
      if (bPriority !== aPriority) {
        return bPriority - aPriority
      }

      // Finally by insertion_order
      return a.entry.insertion_order - b.entry.insertion_order
    })

    const selected: MatchingResult[] = []
    let totalTokens = 0

    for (const result of sorted) {
      // Always include constant entries
      if (result.entry.constant || result.decorators?.get('constant')?.value === true) {
        selected.push(result)
        totalTokens += result.tokens
        continue
      }

      // Check if we can fit this entry
      if (totalTokens + result.tokens <= budget) {
        selected.push(result)
        totalTokens += result.tokens
      } else {
        // Try to find a lower-priority entry to replace
        const lowPriorityIndex = selected.findIndex(s => 
          s.score < result.score - 0.1 &&
          !(s.entry.constant || s.decorators?.get('constant')?.value === true)
        )

        if (lowPriorityIndex !== -1) {
          const replaced = selected[lowPriorityIndex]
          totalTokens = totalTokens - replaced.tokens + result.tokens
          selected[lowPriorityIndex] = result
          logger.debug(
            { replacedId: replaced.entry.id, newId: result.entry.id },
            'Replaced lower priority entry'
          )
        }
      }
    }

    return selected
  }
}

/**
 * Implementation of TokenBudgetCalculator
 */
export class CCV3TokenBudgetCalculator implements TokenBudgetCalculator {
  private strategy: TokenBudgetStrategy

  constructor(strategy?: TokenBudgetStrategy) {
    this.strategy = strategy || new PriorityTokenBudgetStrategy()
  }

  /**
   * Calculate tokens for a single lorebook entry
   */
  async calculateEntryTokens(
    entry: LorebookEntry,
    context: MatchingContext
  ): Promise<number> {
    // Get content from entry
    let content = entry.content

    // Check for @@order decorator which might add content
    const order = entry._decorators?.get('order')?.value
    if (order !== undefined) {
      // Add order information (for debugging/diagnostics)
      content += `\n<!-- order: ${order} -->`
    }

    // Simple token estimation
    // In a real implementation, you would use the actual tokenizer
    // that matches your AI model's tokenization
    const tokens = this.estimateTokens(content)

    return tokens
  }

  /**
   * Calculate total tokens for a list of entries
   */
  async calculateTotalTokens(entries: LorebookEntry[]): Promise<number> {
    let total = 0
    for (const entry of entries) {
      total += await this.calculateEntryTokens(entry, {} as MatchingContext)
    }
    return total
  }

  /**
   * Fit entries to budget using priority-based strategy
   */
  async fitEntriesToBudget(
    results: MatchingResult[],
    budget: number
  ): Promise<MatchingResult[]> {
    // Validate budget
    if (budget <= 0) {
      throw new TokenBudgetError('Token budget must be positive')
    }

    // Filter out non-matching entries
    const matchingResults = results.filter(r => r.matches)

    // Use strategy to fit entries
    const fitted = await this.strategy.fit(matchingResults, budget)

    logger.debug(
      {
        totalResults: results.length,
        matchingResults: matchingResults.length,
        fittedResults: fitted.length,
        budget,
        totalTokens: fitted.reduce((sum, r) => sum + r.tokens, 0)
      },
      'Fitted entries to token budget'
    )

    return fitted
  }

  /**
   * Optimize by priority (alias for fitEntriesToBudget)
   */
  async optimizeByPriority(
    results: MatchingResult[],
    budget: number
  ): Promise<MatchingResult[]> {
    return this.fitEntriesToBudget(results, budget)
  }

  /**
   * Estimate token count for text
   */
  private estimateTokens(text: string): number {
    // This is a simple estimation
    // In a real implementation, use the actual tokenizer
    
    // Remove extra whitespace
    const cleaned = text.trim()
    
    // Count words
    const words = cleaned.split(/\s+/).length
    
    // Estimate tokens (approximately 1.3 tokens per word for English)
    const estimatedTokens = Math.ceil(words * 1.3)
    
    return estimatedTokens
  }

  /**
   * Set budget strategy
   */
  setStrategy(strategy: TokenBudgetStrategy): void {
    this.strategy = strategy
    logger.debug({ strategy: strategy.name }, 'Updated budget strategy')
  }

  /**
   * Get current strategy
   */
  getStrategy(): TokenBudgetStrategy {
    return this.strategy
  }
}

/**
 * Balanced token budget strategy
 * Tries to balance all entries rather than prioritizing high-scoring ones
 */
export class BalancedTokenBudgetStrategy implements TokenBudgetStrategy {
  name = 'balanced'

  async fit(
    results: MatchingResult[],
    budget: number
  ): Promise<MatchingResult[]> {
    // Separate constant and non-constant
    const constantResults = results.filter(r => 
      r.entry.constant || r.decorators?.get('constant')?.value === true
    )
    const nonConstantResults = results.filter(r => 
      !(r.entry.constant || r.decorators?.get('constant')?.value === true)
    )

    const selected: MatchingResult[] = []
    let totalTokens = 0

    // Add all constant entries first
    for (const result of constantResults) {
      selected.push(result)
      totalTokens += result.tokens
    }

    // Calculate average tokens per entry
    const avgTokens = nonConstantResults.length > 0 
      ? nonConstantResults.reduce((sum, r) => sum + r.tokens, 0) / nonConstantResults.length
      : 0

    // Calculate how many entries we can fit
    const remainingBudget = budget - totalTokens
    const maxEntries = avgTokens > 0 ? Math.floor(remainingBudget / avgTokens) : 0

    // Select entries round-robin based on score
    const sorted = [...nonConstantResults].sort((a, b) => b.score - a.score)
    for (let i = 0; i < sorted.length && i < maxEntries; i++) {
      const result = sorted[i]
      selected.push(result)
      totalTokens += result.tokens
    }

    return selected
  }
}

/**
 * Create a token budget calculator instance
 */
export function createTokenBudgetCalculator(
  strategy?: TokenBudgetStrategy
): TokenBudgetCalculator {
  return new CCV3TokenBudgetCalculator(strategy)
}

/**
 * Calculate entry tokens (convenience function)
 */
export async function calculateEntryTokens(
  entry: LorebookEntry,
  context: MatchingContext
): Promise<number> {
  const calculator = createTokenBudgetCalculator()
  return calculator.calculateEntryTokens(entry, context)
}

/**
 * Fit entries to budget (convenience function)
 */
export async function fitEntriesToBudget(
  results: MatchingResult[],
  budget: number
): Promise<MatchingResult[]> {
  const calculator = createTokenBudgetCalculator()
  return calculator.fitEntriesToBudget(results, budget)
}
