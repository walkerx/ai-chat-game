/**
 * Asset Cache System
 *
 * Implements LRU and TTL caching strategies for asset management.
 * Provides efficient caching for assets with configurable eviction policies.
 */

import pino from 'pino'
import type {
  CacheEntry,
  CacheStats,
  CacheConfig,
  LRUCacheEntry,
  TTLCacheEntry,
  BaseAsset,
  AssetURI
} from './types'

// Configure logger
const logger = pino({
  name: 'ccv3-asset-cache',
  level: process.env.LOG_LEVEL || 'info'
})

// ============================================================================
// LRU Cache Implementation
// ============================================================================

/**
 * LRU (Least Recently Used) Cache
 * Evicts least recently accessed entries when capacity is reached
 */
export class LRUCache {
  private maxEntries: number
  private maxSize: number
  private currentSize: number = 0
  private cache: Map<string, LRUCacheEntry<BaseAsset>> = new Map()
  private head: LRUCacheEntry<BaseAsset> | undefined = undefined
  private tail: LRUCacheEntry<BaseAsset> | undefined = undefined
  private accessCount: number = 0
  private hitCount: number = 0
  private missCount: number = 0

  constructor(config: CacheConfig = {}) {
    this.maxEntries = config.maxEntries || 1000
    this.maxSize = config.maxSize || 50 * 1024 * 1024 // 50MB

    logger.debug({ maxEntries: this.maxEntries, maxSize: this.maxSize }, 'Initialized LRU cache')
  }

  /**
   * Get an asset from cache
   */
  get(uri: AssetURI): BaseAsset | undefined {
    const entry = this.cache.get(uri)

    if (!entry) {
      this.missCount++
      return undefined
    }

    // Update access metadata
    this.accessCount++
    this.hitCount++
    entry.accessCount++
    entry.lastAccessed = Date.now()

    // Move to head (most recently used)
    this.moveToHead(entry)

    return entry.asset
  }

  /**
   * Put an asset in cache
   */
  set(uri: AssetURI, asset: BaseAsset): void {
    const existing = this.cache.get(uri)

    if (existing) {
      // Update existing entry
      this.currentSize -= existing.size
      existing.asset = asset
      existing.size = asset.size
      existing.lastAccessed = Date.now()
      existing.accessCount++
      this.currentSize += asset.size

      // Move to head
      this.moveToHead(existing)
    } else {
      // Create new entry
      const entry: LRUCacheEntry<BaseAsset> = {
        key: uri,
        value: asset,
        asset,
        accessCount: 1,
        lastAccessed: Date.now(),
        previous: undefined,
        next: undefined,
        size: asset.size
      }

      // Check if we need to evict
      while (this.cache.size >= this.maxEntries || this.currentSize > this.maxSize) {
        this.evict()
      }

      // Add to cache
      this.cache.set(uri, entry)
      this.currentSize += asset.size

      // Add to head
      this.addToHead(entry)
    }
  }

  /**
   * Check if URI is in cache
   */
  has(uri: AssetURI): boolean {
    return this.cache.has(uri)
  }

  /**
   * Remove an entry from cache
   */
  delete(uri: AssetURI): boolean {
    const entry = this.cache.get(uri)
    if (!entry) {
      return false
    }

    this.removeFromList(entry)
    this.cache.delete(uri)
    this.currentSize -= entry.size

    return true
  }

  /**
   * Clear the entire cache
   */
  clear(): void {
    this.cache.clear()
    this.head = undefined
    this.tail = undefined
    this.currentSize = 0
    this.accessCount = 0
    this.hitCount = 0
    this.missCount = 0

    logger.debug('LRU cache cleared')
  }

  /**
   * Get cache statistics
   */
  getStats(): CacheStats {
    return {
      entryCount: this.cache.size,
      hitCount: this.hitCount,
      missCount: this.missCount,
      hitRate: this.accessCount > 0 ? this.hitCount / this.accessCount : 0,
      totalSize: this.currentSize,
      maxSize: this.maxSize,
      oldestEntry: this.getOldestAccessTime(),
      newestEntry: this.getNewestAccessTime()
    }
  }

  /**
   * Get all cached URIs
   */
  keys(): AssetURI[] {
    return Array.from(this.cache.keys()) as AssetURI[]
  }

  /**
   * Get cache size in bytes
   */
  getSize(): number {
    return this.currentSize
  }

  /**
   * Get number of entries
   */
  getCount(): number {
    return this.cache.size
  }

  // =========================================================================

  /**
   * Add entry to head of doubly linked list
   */
  private addToHead(entry: LRUCacheEntry<BaseAsset>): void {
    if (!this.head) {
      // First entry
      this.head = entry
      this.tail = entry
      entry.previous = undefined
      entry.next = undefined
    } else {
      // Add to head
      entry.previous = undefined
      entry.next = this.head
      this.head.previous = entry
      this.head = entry
    }
  }

  /**
   * Remove entry from doubly linked list
   */
  private removeFromList(entry: LRUCacheEntry<BaseAsset>): void {
    if (entry.previous) {
      entry.previous.next = entry.next
    } else {
      // Entry was head
      this.head = entry.next
    }

    if (entry.next) {
      entry.next.previous = entry.previous
    } else {
      // Entry was tail
      this.tail = entry.previous
    }

    entry.previous = undefined
    entry.next = undefined
  }

  /**
   * Move entry to head (most recently used)
   */
  private moveToHead(entry: LRUCacheEntry<BaseAsset>): void {
    if (entry === this.head) {
      return // Already at head
    }

    this.removeFromList(entry)
    this.addToHead(entry)
  }

  /**
   * Evict least recently used entry
   */
  private evict(): void {
    if (!this.tail) {
      return // Cache is empty
    }

    const evicted = this.tail
    this.removeFromList(evicted)
    this.cache.delete(evicted.key)
    this.currentSize -= evicted.size

    logger.debug({ key: evicted.key, size: evicted.size }, 'Evicted LRU cache entry')
  }

  /**
   * Get oldest access time
   */
  private getOldestAccessTime(): number | undefined {
    if (!this.tail) {
      return undefined
    }
    return this.tail.lastAccessed
  }

  /**
   * Get newest access time
   */
  private getNewestAccessTime(): number | undefined {
    if (!this.head) {
      return undefined
    }
    return this.head.lastAccessed
  }
}

// ============================================================================
// TTL Cache Implementation
// ============================================================================

/**
 * TTL (Time To Live) Cache
 * Evicts entries that have expired based on their TTL
 */
export class TTLCache {
  private maxEntries: number
  private maxSize: number
  private currentSize: number = 0
  private cache: Map<string, TTLCacheEntry<BaseAsset>> = new Map()
  private defaultTTL: number
  private accessCount: number = 0
  private hitCount: number = 0
  private missCount: number = 0
  private cleanupInterval: NodeJS.Timeout

  constructor(config: CacheConfig = {}) {
    this.maxEntries = config.maxEntries || 1000
    this.maxSize = config.maxSize || 50 * 1024 * 1024 // 50MB
    this.defaultTTL = config.ttl || 60 * 60 * 1000 // 1 hour

    // Start periodic cleanup
    this.cleanupInterval = setInterval(() => {
      this.cleanupExpired()
    }, 60000) // Cleanup every minute

    logger.debug({
      maxEntries: this.maxEntries,
      maxSize: this.maxSize,
      defaultTTL: this.defaultTTL
    }, 'Initialized TTL cache')
  }

  /**
   * Destroy the cache and clear interval
   */
  destroy(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval)
    }
  }

  /**
   * Get an asset from cache
   */
  get(uri: AssetURI): BaseAsset | undefined {
    const entry = this.cache.get(uri)

    if (!entry) {
      this.missCount++
      return undefined
    }

    // Check if expired
    if (Date.now() > entry.expiresAt) {
      this.delete(uri)
      this.missCount++
      return undefined
    }

    // Update access metadata
    this.accessCount++
    this.hitCount++
    entry.accessCount++
    entry.lastAccessed = Date.now()

    return entry.asset
  }

  /**
   * Put an asset in cache with TTL
   */
  set(uri: AssetURI, asset: BaseAsset, ttl?: number): void {
    const existing = this.cache.get(uri)

    if (existing) {
      // Update existing entry
      this.currentSize -= existing.size
      existing.asset = asset
      existing.size = asset.size
      existing.lastAccessed = Date.now()
      existing.accessCount++
      existing.expiresAt = Date.now() + (ttl || this.defaultTTL)
      this.currentSize += asset.size
    } else {
      // Create new entry
      const entry: TTLCacheEntry<BaseAsset> = {
        key: uri,
        value: asset,
        asset,
        accessCount: 1,
        lastAccessed: Date.now(),
        createdAt: Date.now(),
        expiresAt: Date.now() + (ttl || this.defaultTTL),
        size: asset.size
      }

      // Check if we need to evict
      while (this.cache.size >= this.maxEntries || this.currentSize > this.maxSize) {
        this.evictOldest()
      }

      // Add to cache
      this.cache.set(uri, entry)
      this.currentSize += asset.size
    }
  }

  /**
   * Check if URI is in cache (doesn't update access time)
   */
  has(uri: AssetURI): boolean {
    const entry = this.cache.get(uri)
    if (!entry) {
      return false
    }

    // Check if expired
    if (Date.now() > entry.expiresAt) {
      this.delete(uri)
      return false
    }

    return true
  }

  /**
   * Remove an entry from cache
   */
  delete(uri: AssetURI): boolean {
    const entry = this.cache.get(uri)
    if (!entry) {
      return false
    }

    this.cache.delete(uri)
    this.currentSize -= entry.size

    return true
  }

  /**
   * Clear the entire cache
   */
  clear(): void {
    this.cache.clear()
    this.currentSize = 0
    this.accessCount = 0
    this.hitCount = 0
    this.missCount = 0

    logger.debug('TTL cache cleared')
  }

  /**
   * Get cache statistics
   */
  getStats(): CacheStats {
    const now = Date.now()
    const expiredCount = Array.from(this.cache.values()).filter(e => e.expiresAt < now).length
    const validCount = this.cache.size - expiredCount

    return {
      entryCount: validCount,
      hitCount: this.hitCount,
      missCount: this.missCount,
      hitRate: this.accessCount > 0 ? this.hitCount / this.accessCount : 0,
      totalSize: this.currentSize,
      maxSize: this.maxSize,
      oldestEntry: this.getOldestCreationTime(),
      newestEntry: this.getNewestCreationTime()
    }
  }

  /**
   * Get all cached URIs (including expired ones for cleanup)
   */
  keys(): AssetURI[] {
    return Array.from(this.cache.keys()) as AssetURI[]
  }

  /**
   * Get cache size in bytes
   */
  getSize(): number {
    return this.currentSize
  }

  /**
   * Get number of entries
   */
  getCount(): number {
    return this.cache.size
  }

  /**
   * Manually trigger cleanup of expired entries
   */
  cleanupExpired(): number {
    const now = Date.now()
    let cleaned = 0

    for (const [uri, entry] of this.cache) {
      if (entry.expiresAt < now) {
        this.cache.delete(uri)
        this.currentSize -= entry.size
        cleaned++
      }
    }

    if (cleaned > 0) {
      logger.debug({ count: cleaned }, 'Cleaned expired TTL cache entries')
    }

    return cleaned
  }

  /**
   * Get time until expiration for a URI
   */
  getTimeToExpiry(uri: AssetURI): number | null {
    const entry = this.cache.get(uri)
    if (!entry) {
      return null
    }

    return Math.max(0, entry.expiresAt - Date.now())
  }

  /**
   * Update TTL for an existing entry
   */
  updateTTL(uri: AssetURI, ttl: number): boolean {
    const entry = this.cache.get(uri)
    if (!entry) {
      return false
    }

    entry.expiresAt = Date.now() + ttl
    entry.lastAccessed = Date.now()
    return true
  }

  // =========================================================================

  /**
   * Evict oldest entry by creation time
   */
  private evictOldest(): void {
    if (this.cache.size === 0) {
      return
    }

    let oldestUri: string | null = null
    let oldestTime = Infinity

    for (const [uri, entry] of this.cache) {
      if (entry.createdAt < oldestTime) {
        oldestTime = entry.createdAt
        oldestUri = uri
      }
    }

    if (oldestUri) {
      const entry = this.cache.get(oldestUri)!
      this.cache.delete(oldestUri)
      this.currentSize -= entry.size

      logger.debug({ key: oldestUri, size: entry.size }, 'Evicted TTL cache entry')
    }
  }

  /**
   * Get oldest creation time
   */
  private getOldestCreationTime(): number | undefined {
    if (this.cache.size === 0) {
      return undefined
    }

    let oldest = Infinity
    for (const entry of this.cache.values()) {
      if (entry.createdAt < oldest) {
        oldest = entry.createdAt
      }
    }

    return oldest
  }

  /**
   * Get newest creation time
   */
  private getNewestCreationTime(): number | undefined {
    if (this.cache.size === 0) {
      return undefined
    }

    let newest = 0
    for (const entry of this.cache.values()) {
      if (entry.createdAt > newest) {
        newest = entry.createdAt
      }
    }

    return newest
  }
}

// ============================================================================
// Combined Cache (LRU + TTL)
// ============================================================================

/**
 * Combined cache that supports both LRU and TTL policies
 */
export class CombinedCache {
  private lru: LRUCache
  private ttl: TTLCache
  private strategy: 'lru' | 'ttl' | 'combined'

  constructor(config: CacheConfig & { strategy?: 'lru' | 'ttl' | 'combined' } = {}) {
    const { strategy = 'combined', ...cacheConfig } = config
    this.strategy = strategy

    this.lru = new LRUCache(cacheConfig)
    this.ttl = new TTLCache(cacheConfig)

    logger.debug({
      strategy: this.strategy
    }, 'Initialized combined cache')
  }

  /**
   * Get an asset from cache
   */
  get(uri: AssetURI): BaseAsset | undefined {
    if (this.strategy === 'lru') {
      return this.lru.get(uri)
    } else if (this.strategy === 'ttl') {
      return this.ttl.get(uri)
    } else {
      // Combined: try LRU first, then TTL
      return this.lru.get(uri) || this.ttl.get(uri)
    }
  }

  /**
   * Put an asset in cache
   */
  set(uri: AssetURI, asset: BaseAsset, ttl?: number): void {
    if (this.strategy === 'lru') {
      this.lru.set(uri, asset)
    } else if (this.strategy === 'ttl') {
      this.ttl.set(uri, asset, ttl)
    } else {
      // Combined: store in both
      this.lru.set(uri, asset)
      this.ttl.set(uri, asset, ttl)
    }
  }

  /**
   * Check if URI is in cache
   */
  has(uri: AssetURI): boolean {
    if (this.strategy === 'lru') {
      return this.lru.has(uri)
    } else if (this.strategy === 'ttl') {
      return this.ttl.has(uri)
    } else {
      return this.lru.has(uri) || this.ttl.has(uri)
    }
  }

  /**
   * Remove an entry from cache
   */
  delete(uri: AssetURI): boolean {
    const lruResult = this.lru.delete(uri)
    const ttlResult = this.ttl.delete(uri)
    return lruResult || ttlResult
  }

  /**
   * Clear the entire cache
   */
  clear(): void {
    this.lru.clear()
    this.ttl.clear()
  }

  /**
   * Get cache statistics
   */
  getStats(): {
    lru: CacheStats
    ttl: CacheStats
    combined: CacheStats
  } {
    const lruStats = this.lru.getStats()
    const ttlStats = this.ttl.getStats()

    return {
      lru: lruStats,
      ttl: ttlStats,
      combined: {
        entryCount: lruStats.entryCount + ttlStats.entryCount,
        hitCount: lruStats.hitCount + ttlStats.hitCount,
        missCount: lruStats.missCount + ttlStats.missCount,
        hitRate: (lruStats.hitCount + ttlStats.hitCount) / (lruStats.hitCount + ttlStats.hitCount + lruStats.missCount + ttlStats.missCount) || 0,
        totalSize: lruStats.totalSize + ttlStats.totalSize,
        maxSize: Math.max(lruStats.maxSize, ttlStats.maxSize),
        oldestEntry: Math.min(lruStats.oldestEntry || Infinity, ttlStats.oldestEntry || Infinity) === Infinity ? undefined : Math.min(lruStats.oldestEntry || Infinity, ttlStats.oldestEntry || Infinity),
        newestEntry: Math.max(lruStats.newestEntry || 0, ttlStats.newestEntry || 0)
      }
    }
  }

  /**
   * Get all cached URIs
   */
  keys(): AssetURI[] {
    if (this.strategy === 'lru') {
      return this.lru.keys()
    } else if (this.strategy === 'ttl') {
      return this.ttl.keys()
    } else {
      const lruKeys = this.lru.keys()
      const ttlKeys = this.ttl.keys()
      return Array.from(new Set([...lruKeys, ...ttlKeys])) as AssetURI[]
    }
  }

  /**
   * Get cache size
   */
  getSize(): number {
    return this.lru.getSize() + this.ttl.getSize()
  }

  /**
   * Get entry count
   */
  getCount(): number {
    return this.lru.getCount() + this.ttl.getCount()
  }

  /**
   * Destroy the cache
   */
  destroy(): void {
    this.clear()
  }
}

/**
 * Create a cache instance
 */
export function createCache(config: CacheConfig & { strategy?: 'lru' | 'ttl' | 'combined' } = {}): CombinedCache {
  return new CombinedCache(config)
}
