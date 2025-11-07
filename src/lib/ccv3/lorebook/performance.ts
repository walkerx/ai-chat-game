/**
 * Lorebook Performance Optimization
 * 
 * Provides caching and performance optimization for the lorebook system.
 * Includes LRU cache, result caching, and performance monitoring.
 */

import pino from 'pino'
import type {
  LorebookEntry,
  MatchingContext,
  MatchingResult,
  LorebookMatcher
} from './types'

// Configure logger
const logger = pino({
  name: 'ccv3-lorebook-performance',
  level: process.env.LOG_LEVEL || 'info'
})

/**
 * Cache entry for matching results
 */
interface MatchingCacheEntry {
  result: MatchingResult[]
  timestamp: number
  turnCount: number
  messageHash: string
  accessCount: number
  lastAccess: number
}

/**
 * Performance statistics
 */
export interface LorebookPerformanceStats {
  cache: {
    size: number
    maxSize: number
    hitCount: number
    missCount: number
    hitRate: number
  }
  matching: {
    totalMatches: number
    totalTime: number
    averageTime: number
    cacheHitRate: number
  }
  entries: {
    totalEntries: number
    averageTokens: number
    constantEntries: number
  }
}

/**
 * LRU Cache for matching results
 */
export class MatchingResultCache {
  private cache: Map<string, MatchingCacheEntry> = new Map()
  private maxSize: number
  private hitCount: number = 0
  private missCount: number = 0
  private matchingTime: number = 0
  private matchCount: number = 0

  constructor(maxSize: number = 100) {
    this.maxSize = maxSize
  }

  /**
   * Get cached matching result
   */
  get(
    context: MatchingContext,
    characterBookHash: string
  ): MatchingResult[] | null {
    const key = this.generateCacheKey(context, characterBookHash)
    const entry = this.cache.get(key)

    if (!entry) {
      this.missCount++
      return null
    }

    // Update LRU tracking
    entry.lastAccess = Date.now()
    entry.accessCount++
    this.hitCount++

    logger.debug(
      { key, accessCount: entry.accessCount },
      'Cache hit for matching result'
    )

    return entry.result
  }

  /**
   * Set cached matching result
   */
  set(
    context: MatchingContext,
    characterBookHash: string,
    result: MatchingResult[]
  ): void {
    const key = this.generateCacheKey(context, characterBookHash)

    // Remove oldest entry if at capacity
    if (this.cache.size >= this.maxSize) {
      this.evictOldest()
    }

    this.cache.set(key, {
      result,
      timestamp: Date.now(),
      turnCount: context.turnCount,
      messageHash: this.hashMessage(context.currentMessage),
      accessCount: 1,
      lastAccess: Date.now()
    })

    logger.debug(
      { key, resultCount: result.length },
      'Cached matching result'
    )
  }

  /**
   * Clear cache
   */
  clear(): void {
    this.cache.clear()
    logger.debug('Cleared matching result cache')
  }

  /**
   * Get cache statistics
   */
  getStats() {
    const totalRequests = this.hitCount + this.missCount
    const hitRate = totalRequests > 0 ? this.hitCount / totalRequests : 0

    return {
      size: this.cache.size,
      maxSize: this.maxSize,
      hitCount: this.hitCount,
      missCount: this.missCount,
      hitRate
    }
  }

  /**
   * Generate cache key for context
   */
  private generateCacheKey(
    context: MatchingContext,
    characterBookHash: string
  ): string {
    const parts = [
      characterBookHash,
      context.turnCount.toString(),
      this.hashMessage(context.currentMessage),
      (context.tokenBudget || 0).toString(),
      (context.scanDepth || 0).toString()
    ]

    return parts.join('|')
  }

  /**
   * Hash a message for cache key
   */
  private hashMessage(message: string): string {
    // Simple hash function
    let hash = 0
    for (let i = 0; i < message.length; i++) {
      const char = message.charCodeAt(i)
      hash = ((hash << 5) - hash) + char
      hash = hash & hash // Convert to 32-bit integer
    }
    return Math.abs(hash).toString(36)
  }

  /**
   * Evict oldest cache entry
   */
  private evictOldest(): void {
    let oldestKey: string | null = null
    let oldestTime = Date.now()

    for (const [key, entry] of this.cache.entries()) {
      if (entry.lastAccess < oldestTime) {
        oldestTime = entry.lastAccess
        oldestKey = key
      }
    }

    if (oldestKey) {
      this.cache.delete(oldestKey)
      logger.debug({ key: oldestKey }, 'Evicted oldest cache entry')
    }
  }
}

/**
 * Performance monitoring wrapper for lorebook matcher
 */
export class PerformanceOptimizedMatcher implements LorebookMatcher {
  private matcher: LorebookMatcher
  private cache: MatchingResultCache
  private globalEntries: LorebookEntry[] = []

  constructor(
    matcher: LorebookMatcher,
    cacheSize: number = 100
  ) {
    this.matcher = matcher
    this.cache = new MatchingResultCache(cacheSize)
  }

  async match(
    entry: LorebookEntry,
    context: MatchingContext
  ): Promise<MatchingResult> {
    const startTime = Date.now()
    try {
      const result = await this.matcher.match(entry, context)
      return result
    } finally {
      this.matchTime += Date.now() - startTime
    }
  }

  async calculateScore(
    entry: LorebookEntry,
    context: MatchingContext
  ): Promise<number> {
    const startTime = Date.now()
    try {
      const score = await this.matcher.calculateScore(entry, context)
      return score
    } finally {
      this.matchTime += Date.now() - startTime
    }
  }

  async filterByTokenBudget(
    results: MatchingResult[],
    budget: number
  ): Promise<MatchingResult[]> {
    // Try cache first
    const characterBookHash = this.hashEntries(results.map(r => r.entry))
    const cached = this.cache.get({ 
      turnCount: 0, 
      currentMessage: '',
      chatHistory: [],
      activeGreeting: 0,
      locale: 'en'
    }, characterBookHash)

    if (cached) {
      return cached
    }

    const startTime = Date.now()
    try {
      const filtered = await this.matcher.filterByTokenBudget(results, budget)
      
      // Cache the result
      this.cache.set({
        turnCount: 0,
        currentMessage: '',
        chatHistory: [],
        activeGreeting: 0,
        locale: 'en',
        tokenBudget: budget
      }, characterBookHash, filtered)

      return filtered
    } finally {
      this.matchTime += Date.now() - startTime
    }
  }

  addGlobalEntry(entry: LorebookEntry): void {
    this.matcher.addGlobalEntry(entry)
    this.globalEntries.push(entry)
  }

  removeGlobalEntry(id: string | number): void {
    this.matcher.removeGlobalEntry(id)
    this.globalEntries = this.globalEntries.filter(e => e.id !== id)
  }

  getGlobalEntries(): LorebookEntry[] {
    return this.matcher.getGlobalEntries()
  }

  clearGlobalEntries(): void {
    this.matcher.clearGlobalEntries()
    this.globalEntries = []
  }

  /**
   * Get performance statistics
   */
  getStats(): LorebookPerformanceStats {
    const cacheStats = this.cache.getStats()

    return {
      cache: cacheStats,
      matching: {
        totalMatches: this.matchCount,
        totalTime: this.matchTime,
        averageTime: this.matchCount > 0 ? this.matchTime / this.matchCount : 0,
        cacheHitRate: cacheStats.hitRate
      },
      entries: {
        totalEntries: this.globalEntries.length,
        averageTokens: 0, // Calculate if needed
        constantEntries: this.globalEntries.filter(e => e.constant).length
      }
    }
  }

  /**
   * Clear performance cache
   */
  clearCache(): void {
    this.cache.clear()
  }

  private matchCount: number = 0
  private matchTime: number = 0

  private hashEntries(entries: LorebookEntry[]): string {
    // Simple hash based on entry IDs and insertion order
    const ids = entries.map(e => e.id || e.name || '').join(',')
    const orders = entries.map(e => e.insertion_order).join(',')
    return `${ids}|${orders}`
  }
}

/**
 * Create performance-optimized matcher
 */
export function createPerformanceOptimizedMatcher(
  matcher: LorebookMatcher,
  cacheSize?: number
): PerformanceOptimizedMatcher {
  return new PerformanceOptimizedMatcher(matcher, cacheSize)
}

/**
 * Performance monitoring decorator
 */
export function withPerformanceMonitoring<T extends LorebookMatcher>(
  matcher: T,
  cacheSize?: number
): T & { getStats: () => LorebookPerformanceStats; clearCache: () => void } {
  const optimized = createPerformanceOptimizedMatcher(matcher, cacheSize)
  
  return {
    ...matcher,
    ...optimized,
    getStats: () => optimized.getStats(),
    clearCache: () => optimized.clearCache()
  }
}

/**
 * Performance benchmark utility
 */
export async function benchmarkLorebookMatching(
  entries: LorebookEntry[],
  context: MatchingContext,
  iterations: number = 100
): Promise<{ averageTime: number; totalTime: number; results: MatchingResult[] }> {
  const startTime = Date.now()

  for (let i = 0; i < iterations; i++) {
    // Run matching iteration
    // (This is a placeholder - actual implementation would use the matcher)
  }

  const totalTime = Date.now() - startTime
  const averageTime = totalTime / iterations

  logger.info(
    { iterations, totalTime, averageTime },
    'Lorebook matching benchmark completed'
  )

  return {
    averageTime,
    totalTime,
    results: []
  }
}
