/**
 * Lorebook Matching Engine
 * 
 * Matches lorebook entries against chat context with support for:
 * - Key matching (exact, regex, case sensitivity)
 * - Scan depth logic
 * - Token budget management
 * - Priority-based entry selection
 * - Entry sorting by insertion_order
 * - Decorator application (@@depth, @@activate_after, etc.)
 */

import pino from 'pino'
import {
  LorebookEntry,
  MatchingContext,
  MatchingResult,
  LorebookMatcher,
  LorebookPosition,
  TokenBudgetError
} from './types'
import { parseDecorators } from './decorators'

// Configure logger
const logger = pino({
  name: 'ccv3-lorebook-matcher',
  level: process.env.LOG_LEVEL || 'info'
})

/**
 * Implementation of LorebookMatcher
 */
export class CCV3LorebookMatcher implements LorebookMatcher {
  private globalEntries: LorebookEntry[] = []
  private matchCache: Map<string, MatchingResult[]> = new Map()
  private cacheEnabled: boolean = true
  private maxCacheSize: number = 1000

  /**
   * Add a global lorebook entry
   */
  addGlobalEntry(entry: LorebookEntry): void {
    this.globalEntries.push(entry)
    logger.debug(
      { entryId: entry.id, entryName: entry.name },
      'Added global lorebook entry'
    )
  }

  /**
   * Remove a global lorebook entry
   */
  removeGlobalEntry(id: string | number): void {
    const index = this.globalEntries.findIndex(e => e.id === id)
    if (index !== -1) {
      const removed = this.globalEntries.splice(index, 1)
      logger.debug(
        { entryId: removed[0].id, entryName: removed[0].name },
        'Removed global lorebook entry'
      )
    }
  }

  /**
   * Get all global lorebook entries
   */
  getGlobalEntries(): LorebookEntry[] {
    return [...this.globalEntries]
  }

  /**
   * Clear all global lorebook entries
   */
  clearGlobalEntries(): void {
    const count = this.globalEntries.length
    this.globalEntries = []
    logger.debug({ count }, 'Cleared all global lorebook entries')
  }

  /**
   * Match a lorebook entry against the context
   */
  async match(
    entry: LorebookEntry,
    context: MatchingContext
  ): Promise<MatchingResult> {
    // Parse decorators from entry content
    if (!entry._decorators) {
      entry._decorators = await parseDecorators(entry.content)
    }

    // Check if entry is enabled
    if (!entry.enabled) {
      return {
        entry,
        matches: false,
        score: 0,
        reason: 'Entry is disabled',
        tokens: 0,
        decorators: entry._decorators
      }
    }

    // Check @@activate_after decorator
    const activateAfter = entry._decorators.get('activate_after')?.value as number | undefined
    if (activateAfter !== undefined && context.turnCount < activateAfter) {
      return {
        entry,
        matches: false,
        score: 0,
        reason: `Not activated yet (turn ${context.turnCount} < ${activateAfter})`,
        tokens: await this.calculateEntryTokens(entry, context),
        decorators: entry._decorators
      }
    }

    // Check @@is_greeting decorator
    const isGreeting = entry._decorators.get('is_greeting')?.value as boolean | undefined
    if (isGreeting !== undefined) {
      // If decorator is present, require it to match activeGreeting
      if (context.activeGreeting === 0 && isGreeting) {
        return {
          entry,
          matches: false,
          score: 0,
          reason: 'Entry is for greetings only',
          tokens: await this.calculateEntryTokens(entry, context),
          decorators: entry._decorators
        }
      }
    }

    // Check constant entries
    if (entry.constant === true || entry._decorators.get('constant')?.value === true) {
      // Constant entries are always included
      const tokens = await this.calculateEntryTokens(entry, context)
      return {
        entry,
        matches: true,
        score: await this.calculateScore(entry, context),
        reason: 'Constant entry (always included)',
        tokens,
        position: entry.position || (entry._decorators.get('position')?.value as LorebookPosition),
        decorators: entry._decorators
      }
    }

    // Check if entry matches current context
    const matches = await this.checkEntryMatch(entry, context)
    
    if (!matches) {
      return {
        entry,
        matches: false,
        score: 0,
        reason: 'No key match in context',
        tokens: 0,
        decorators: entry._decorators
      }
    }

    // Calculate score and tokens
    const score = await this.calculateScore(entry, context)
    const tokens = await this.calculateEntryTokens(entry, context)

    return {
      entry,
      matches: true,
      score,
      reason: 'Matched',
      tokens,
      position: entry.position || (entry._decorators.get('position')?.value as LorebookPosition),
      decorators: entry._decorators
    }
  }

  /**
   * Calculate match score for an entry
   */
  async calculateScore(
    entry: LorebookEntry,
    context: MatchingContext
  ): Promise<number> {
    let score = 0.5 // Base score

    // Get decorator values
    const displayDepth = entry._decorators?.get('display_depth')?.value as number | undefined
    const lastActivate = entry._decorators?.get('last_activate')?.value as number | undefined
    const priority = entry.priority || entry._decorators?.get('order')?.value as number | undefined

    // Score based on key match position (current message scores higher)
    if (this.hasKeyInCurrentMessage(entry, context.currentMessage)) {
      score += 0.3
    }

    // Score based on recent messages
    const recentMatches = this.countKeyMatchesInHistory(entry, context.chatHistory, 5)
    score += Math.min(recentMatches * 0.05, 0.2)

    // Score based on display depth
    if (displayDepth !== undefined) {
      // Higher display depth = higher score
      score += (displayDepth / 100) * 0.1
    }

    // Score based on priority
    if (priority !== undefined) {
      // Higher priority = higher score
      score += Math.min(priority / 10000, 0.2)
    }

    // Score based on insertion order
    score += Math.max(0, (1000 - entry.insertion_order) / 10000)

    // Normalize score to 0-1 range
    return Math.min(Math.max(score, 0), 1)
  }

  /**
   * Filter matching results by token budget
   */
  async filterByTokenBudget(
    results: MatchingResult[],
    budget: number
  ): Promise<MatchingResult[]> {
    // Separate constant and non-constant entries
    const constantResults = results.filter(r => r.entry.constant || r.decorators?.get('constant')?.value === true)
    const nonConstantResults = results.filter(r => !(r.entry.constant || r.decorators?.get('constant')?.value === true))

    // Sort by score (descending)
    constantResults.sort((a, b) => b.score - a.score)
    nonConstantResults.sort((a, b) => b.score - a.score)

    const selected: MatchingResult[] = []
    let totalTokens = 0

    // Add all constant entries first (they must be included)
    for (const result of constantResults) {
      if (result.matches) {
        selected.push(result)
        totalTokens += result.tokens
      }
    }

    // Add non-constant entries within budget
    for (const result of nonConstantResults) {
      if (!result.matches) continue

      // Check @@force_insert decorator
      const forceInsert = result.decorators?.get('force_insert')?.value as number | undefined
      const percent = result.decorators?.get('percent')?.value as number | undefined

      // If @@force_insert is set, include based on percentage
      if (forceInsert !== undefined && percent !== undefined) {
        const random = Math.random() * 100
        if (random > percent) {
          continue // Skip based on percentage
        }
      } else if (percent !== undefined) {
        // If only percent is set, use it for random inclusion
        const random = Math.random() * 100
        if (random > percent) {
          continue // Skip based on percentage
        }
      }

      // Check if adding this entry would exceed budget
      if (totalTokens + result.tokens <= budget) {
        selected.push(result)
        totalTokens += result.tokens
      } else {
        // Entry doesn't fit, but check if it's high priority
        if (result.score > 0.8) {
          // Try to find a lower-scoring entry to replace
          const lowPriorityIndex = selected.findIndex(s => s.score < result.score - 0.2)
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
    }

    logger.debug(
      {
        totalResults: results.length,
        selectedCount: selected.length,
        totalTokens,
        budget
      },
      'Filtered results by token budget'
    )

    return selected
  }

  /**
   * Check if an entry matches the context
   */
  private async checkEntryMatch(
    entry: LorebookEntry,
    context: MatchingContext
  ): Promise<boolean> {
    // Parse decorators
    if (!entry._decorators) {
      entry._decorators = await parseDecorators(entry.content)
    }

    // Get scan depth
    const scanDepth = entry._decorators.get('depth')?.value as number | undefined ||
                      context.scanDepth ||
                      10

    // Check current message
    if (this.hasKeyInCurrentMessage(entry, context.currentMessage)) {
      return true
    }

    // Check chat history within scan depth
    const historyToScan = context.chatHistory.slice(-scanDepth)
    for (const message of historyToScan) {
      if (this.hasKeyInMessage(entry, message.content)) {
        return true
      }
    }

    return false
  }

  /**
   * Check if entry has keys in current message
   */
  private hasKeyInCurrentMessage(entry: LorebookEntry, currentMessage: string): boolean {
    return this.hasKeyInMessage(entry, currentMessage)
  }

  /**
   * Check if entry has keys in a specific message
   */
  private hasKeyInMessage(entry: LorebookEntry, message: string): boolean {
    const text = message.toLowerCase()

    // Check primary keys
    for (const key of entry.keys) {
      if (this.matchesKey(key, text)) {
        return true
      }
    }

    // Check secondary keys if available
    if (entry.secondary_keys) {
      for (const key of entry.secondary_keys) {
        if (this.matchesKey(key, text)) {
          return true
        }
      }
    }

    return false
  }

  /**
   * Check if a key matches the text
   */
  private matchesKey(key: string, text: string): boolean {
    // Check if regex
    if (key.startsWith('/') && key.endsWith('/')) {
      try {
        const regexStr = key.slice(1, -1)
        const regex = new RegExp(regexStr, 'i')
        return regex.test(text)
      } catch (error) {
        logger.warn(
          { key, error: error instanceof Error ? error.message : error },
          'Invalid regex key in lorebook entry'
        )
        return false
      }
    }

    // Exact match (case-insensitive)
    return text.includes(key.toLowerCase())
  }

  /**
   * Count key matches in chat history
   */
  private countKeyMatchesInHistory(
    entry: LorebookEntry,
    history: Array<{ content: string }>,
    recentCount: number
  ): number {
    const recent = history.slice(-recentCount)
    let count = 0

    for (const message of recent) {
      if (this.hasKeyInMessage(entry, message.content)) {
        count++
      }
    }

    return count
  }

  /**
   * Calculate tokens for an entry
   */
  private async calculateEntryTokens(entry: LorebookEntry, context: MatchingContext): Promise<number> {
    // Simple token estimation (can be improved with actual tokenizer)
    const words = entry.content.split(/\s+/).length
    const estimatedTokens = Math.ceil(words * 1.3) // Rough estimate: 1.3 tokens per word
    
    return estimatedTokens
  }

  /**
   * Clear the match cache
   */
  clearCache(): void {
    this.matchCache.clear()
    logger.debug('Cleared match cache')
  }

  /**
   * Enable/disable caching
   */
  setCachingEnabled(enabled: boolean): void {
    this.cacheEnabled = enabled
    if (!enabled) {
      this.clearCache()
    }
    logger.debug({ enabled }, 'Updated caching setting')
  }

  /**
   * Get cache statistics
   */
  getCacheStats(): { size: number; maxSize: number } {
    return {
      size: this.matchCache.size,
      maxSize: this.maxCacheSize
    }
  }
}

/**
 * Create a lorebook matcher instance
 */
export function createLorebookMatcher(): LorebookMatcher {
  return new CCV3LorebookMatcher()
}

/**
 * Match lorebook entries (convenience function)
 */
export async function matchLorebookEntries(
  entries: LorebookEntry[],
  context: MatchingContext,
  globalEntries?: LorebookEntry[]
): Promise<MatchingResult[]> {
  const matcher = createLorebookMatcher()
  
  if (globalEntries) {
    for (const entry of globalEntries) {
      matcher.addGlobalEntry(entry)
    }
  }

  const results: MatchingResult[] = []

  for (const entry of entries) {
    const result = await matcher.match(entry, context)
    results.push(result)
  }

  return results
}
