/**
 * CCV3 Asset Manager
 *
 * Main asset management system that orchestrates all asset loaders and provides
 * a unified interface for loading, caching, and managing assets.
 */

import pino from 'pino'
import type {
  AssetURI,
  BaseAsset,
  AssetManager,
  AssetManagerConfig,
  AssetManagerStats,
  AssetLoadOptions,
  AssetLoadResult,
  PreloadStrategy,
  ValidationResult,
  CacheStats,
  AssetType,
  AssetMetrics,
  MetricsAggregator,
  AssetFilter,
  RegistryStats,
  AssetLoader
} from './types'
import { EmbeddedAssetLoader } from './embedded'
import { CcDefaultAssetLoader } from './ccdefault'
import { HttpAssetLoader } from './http'
import { DataUriAssetLoader } from './data'
import { CombinedCache, createCache } from './cache'

// Configure logger
const logger = pino({
  name: 'ccv3-asset-manager',
  level: process.env.LOG_LEVEL || 'info'
})

/**
 * Internal asset manager implementation
 */
export class CCV3AssetManager implements AssetManager {
  private config: AssetManagerConfig
  private cache: CombinedCache
  private loaders: Map<string, AssetLoader> = new Map()
  private metrics: MetricsAggregator
  private initialized: boolean = false
  private loadingQueue: Map<string, Promise<AssetLoadResult>> = new Map()
  private maxConcurrentLoads: number
  private activeLoads: Set<string> = new Set()
  private loadQueue: string[] = []
  private charxArchives: Map<string, string> = new Map() // characterId -> CHARX path

  constructor(config: AssetManagerConfig = {}) {
    this.config = {
      cache: {
        maxEntries: 1000,
        maxSize: 50 * 1024 * 1024, // 50MB
        ttl: 60 * 60 * 1000, // 1 hour
        lru: true
      },
      loadTimeout: 10000,
      maxConcurrentLoads: 5,
      retryAttempts: 3,
      retryDelay: 1000,
      enableValidation: true,
      enablePreloading: true,
      enableMetrics: true,
      ...config
    }

    this.maxConcurrentLoads = this.config.maxConcurrentLoads || 5
    this.cache = createCache({
      ...this.config.cache,
      strategy: 'combined'
    })

    // Initialize loaders
    this.initializeLoaders()

    // Initialize metrics
    this.metrics = this.createMetricsAggregator()

    logger.info({
      config: this.config
    }, 'Initialized CCV3 Asset Manager')
  }

  /**
   * Initialize the asset manager
   */
  async initialize(): Promise<void> {
    if (this.initialized) {
      return
    }

    logger.info('Initializing asset manager...')

    // Initialize all loaders
    for (const [scheme, loader] of this.loaders) {
      if ('initialize' in loader && typeof loader.initialize === 'function') {
        try {
          await (loader as any).initialize()
          logger.debug({ scheme }, 'Initialized loader')
        } catch (error) {
          logger.error({ scheme, error }, 'Failed to initialize loader')
        }
      }
    }

    this.initialized = true
    logger.info('Asset manager initialized')
  }

  /**
   * Shutdown the asset manager
   */
  async shutdown(): Promise<void> {
    if (!this.initialized) {
      return
    }

    logger.info('Shutting down asset manager...')

    // Wait for all active loads to complete
    await this.waitForActiveLoads()

    // Shutdown loaders
    for (const [scheme, loader] of this.loaders) {
      if ('shutdown' in loader && typeof loader.shutdown === 'function') {
        try {
          await (loader as any).shutdown()
          logger.debug({ scheme }, 'Shutdown loader')
        } catch (error) {
          logger.error({ scheme, error }, 'Failed to shutdown loader')
        }
      }
    }

    // Clear cache
    this.cache.clear()

    this.initialized = false
    logger.info('Asset manager shutdown complete')
  }

  /**
   * Get an asset synchronously from cache
   */
  getAssetSync<T extends BaseAsset = BaseAsset>(uri: AssetURI): T | null {
    const asset = this.cache.get(uri) as T | null

    if (asset) {
      logger.debug({ uri, type: asset.type, size: asset.size }, 'Cache hit')
    } else {
      logger.debug({ uri }, 'Cache miss')
    }

    return asset
  }

  /**
   * Get an asset asynchronously (loads if not in cache)
   */
  async getAsset<T extends BaseAsset = BaseAsset>(uri: AssetURI, options?: AssetLoadOptions): Promise<T | null> {
    // Check cache first
    const cached = this.getAssetSync<T>(uri)
    if (cached) {
      return cached
    }

    // Load the asset
    const result = await this.loadAsset<T>(uri, options)

    if (result.success && result.asset) {
      // Cache the result
      this.cache.set(uri, result.asset)
    }

    return result.asset || null
  }

  /**
   * Load an asset from source
   */
  async loadAsset<T extends BaseAsset = BaseAsset>(
    uri: AssetURI,
    options?: AssetLoadOptions
  ): Promise<AssetLoadResult<T>> {
    if (!this.initialized) {
      await this.initialize()
    }

    const startTime = Date.now()
    const opts = {
      cache: true,
      priority: 'normal' as const,
      ...options
    }

    // Record the load start
    this.recordLoadStart(uri)

    logger.debug({ uri, options: opts }, 'Loading asset')

    try {
      // Get the appropriate loader
      const loader = this.getLoaderForUri(uri)
      if (!loader) {
        return this.createErrorResult<T>(uri, 'NO_LOADER', 'No loader available for this URI scheme')
      }

      // Load using the loader
      const result = await loader.load(uri, {
        validate: this.config.enableValidation,
        extractMetadata: true,
        timeout: this.config.loadTimeout,
        ...opts
      })

      const loadTime = Date.now() - startTime

      // Record metrics
      this.recordMetric({
        loadTime,
        cacheHit: result.cacheHit,
        fileSize: result.asset?.size || 0,
        timestamp: Date.now()
      })

      // Cache the result if successful and caching is enabled
      if (result.success && result.asset && opts.cache) {
        this.cache.set(uri, result.asset)
      }

      logger.info({
        uri,
        success: result.success,
        type: result.asset?.type,
        size: result.asset?.size,
        loadTime,
        cacheHit: result.cacheHit
      })

      return result as AssetLoadResult<T>
    } catch (error) {
      const loadTime = Date.now() - startTime
      logger.error({ uri, error }, 'Asset loading failed')

      return {
        success: false,
        error: {
          code: 'LOAD_FAILED',
          message: error instanceof Error ? error.message : 'Unknown error',
          uri,
          recoverable: false
        },
        loadTime,
        cacheHit: false
      } as AssetLoadResult<T>
    } finally {
      this.recordLoadEnd(uri)
    }
  }

  /**
   * Preload multiple assets
   */
  async preloadAssets(uris: AssetURI[], options?: AssetLoadOptions): Promise<AssetLoadResult[]> {
    if (!this.initialized) {
      await this.initialize()
    }

    const validUris = uris.filter(uri => this.getLoaderForUri(uri) !== null)

    if (validUris.length === 0) {
      return []
    }

    logger.info({ count: validUris.length }, 'Preloading assets')

    const results: AssetLoadResult[] = []

    // Process in batches to respect concurrency limits
    const batchSize = this.maxConcurrentLoads
    const batches = this.chunkArray(validUris, batchSize)

    for (const batch of batches) {
      const batchPromises = batch.map(uri => this.loadAsset(uri, { ...options, cache: true }))
      const batchResults = await Promise.allSettled(batchPromises)

      for (const result of batchResults) {
        if (result.status === 'fulfilled') {
          results.push(result.value)
        } else {
          results.push({
            success: false,
            error: {
              code: 'PRELOAD_ERROR',
              message: result.reason?.message || 'Preload failed',
              uri: '' as AssetURI,
              recoverable: false
            },
            loadTime: 0,
            cacheHit: false
          })
        }
      }
    }

    const successCount = results.filter(r => r.success).length
    const failCount = results.length - successCount

    logger.info({ total: uris.length, success: successCount, failed: failCount }, 'Preloading complete')

    return results
  }

  /**
   * Preload assets with custom strategy
   */
  async preloadAssetsWithStrategy(
    uris: AssetURI[],
    strategy: PreloadStrategy
  ): Promise<AssetLoadResult[]> {
    // Sort URIs by priority
    const priorityMap = new Map(strategy.priority.map((uri, index) => [uri, index]))
    const sortedUris = uris.sort((a, b) => {
      const aIndex = priorityMap.has(a) ? priorityMap.get(a)! : Infinity
      const bIndex = priorityMap.has(b) ? priorityMap.get(b)! : Infinity
      return aIndex - bIndex
    })

    // Process in prioritized batches
    const results: AssetLoadResult[] = []
    const batchSize = strategy.parallel ? strategy.batchSize : 1

    for (let i = 0; i < sortedUris.length; i += batchSize) {
      const batch = sortedUris.slice(i, i + batchSize)

      if (strategy.parallel) {
        // Load in parallel
        const batchResults = await Promise.all(
          batch.map(uri => this.loadAsset(uri, { cache: true, priority: 'high' }))
        )
        results.push(...batchResults)
      } else {
        // Load sequentially
        for (const uri of batch) {
          const result = await this.loadAsset(uri, { cache: true, priority: 'high' })
          results.push(result)

          // Report progress
          if (strategy.onProgress) {
            strategy.onProgress(results.length, sortedUris.length)
          }
        }
      }
    }

    return results
  }

  /**
   * Validate an asset
   */
  async validateAsset(uri: AssetURI): Promise<ValidationResult> {
    const loader = this.getLoaderForUri(uri)
    if (!loader) {
      return {
        valid: false,
        errors: [{ code: 'NO_LOADER', message: 'No loader available for this URI scheme' }],
        warnings: []
      }
    }

    try {
      const isValid = await loader.validate(uri)
      return {
        valid: isValid,
        errors: isValid ? [] : [{ code: 'VALIDATION_FAILED', message: 'Asset validation failed' }],
        warnings: []
      }
    } catch (error) {
      return {
        valid: false,
        errors: [
          {
            code: 'VALIDATION_ERROR',
            message: error instanceof Error ? error.message : 'Validation error'
          }
        ],
        warnings: []
      }
    }
  }

  /**
   * Validate an asset synchronously
   */
  validateAssetSync(uri: AssetURI): ValidationResult {
    // Simple synchronous validation - check if we have a loader
    const loader = this.getLoaderForUri(uri)
    if (!loader) {
      return {
        valid: false,
        errors: [{ code: 'NO_LOADER', message: 'No loader available for this URI scheme' }],
        warnings: []
      }
    }

    return {
      valid: true,
      errors: [],
      warnings: []
    }
  }

  /**
   * Check if an asset is in cache
   */
  isCached(uri: AssetURI): boolean {
    return this.cache.has(uri)
  }

  /**
   * Cache an asset manually
   */
  cacheAsset(uri: AssetURI, asset: BaseAsset): void {
    this.cache.set(uri, asset)
    logger.debug({ uri, type: asset.type, size: asset.size }, 'Asset manually cached')
  }

  /**
   * Remove an asset from cache
   */
  removeFromCache(uri: AssetURI): void {
    this.cache.delete(uri)
    logger.debug({ uri }, 'Asset removed from cache')
  }

  /**
   * Clear the entire cache
   */
  clearCache(): void {
    this.cache.clear()
    logger.info('Cache cleared')
  }

  /**
   * Get cache statistics
   */
  getCacheStats(): CacheStats {
    const stats = this.cache.getStats()
    return stats.combined
  }

  /**
   * Get available assets (from cache)
   */
  getAvailableAssets(): AssetURI[] {
    return this.cache.keys()
  }

  /**
   * Get asset metadata
   */
  getAssetMetadata(uri: AssetURI): any {
    const asset = this.cache.get(uri)
    return asset?.metadata || null
  }

  /**
   * Get asset type
   */
  getAssetType(uri: AssetURI): AssetType | null {
    const asset = this.cache.get(uri)
    return asset?.type || null
  }

  /**
   * Check if asset is currently loaded
   */
  isAssetLoaded(uri: AssetURI): boolean {
    return this.cache.has(uri) || this.activeLoads.has(uri)
  }

  /**
   * Get manager statistics
   */
  getStats(): AssetManagerStats {
    const cacheStats = this.getCacheStats()

    return {
      totalLoaded: cacheStats.entryCount,
      totalCached: cacheStats.entryCount,
      totalFailed: 0, // TODO: Track failed loads
      totalPreloaded: 0, // TODO: Track preloaded
      cacheStats,
      loadTimes: {
        average: 0, // TODO: Calculate from metrics
        min: 0,
        max: 0,
        median: 0
      },
      activeLoads: this.activeLoads.size,
      queueSize: this.loadQueue.length
    }
  }

  /**
   * Reset statistics
   */
  resetStats(): void {
    // TODO: Reset metrics
    logger.info('Statistics reset')
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<AssetManagerConfig>): void {
    this.config = { ...this.config, ...config }
    logger.info({ config: this.config }, 'Configuration updated')
  }

  /**
   * Get current configuration
   */
  getConfig(): AssetManagerConfig {
    return { ...this.config }
  }

  /**
   * Register a CHARX archive for embedded assets
   */
  registerCharxArchive(characterId: string, charxPath: string): void {
    this.charxArchives.set(characterId, charxPath)
    logger.info({ characterId, charxPath }, 'Registered CHARX archive')
  }

  /**
   * Unregister a CHARX archive
   */
  unregisterCharxArchive(characterId: string): void {
    this.charxArchives.delete(characterId)
    logger.info({ characterId }, 'Unregistered CHARX archive')
  }

  /**
   * Get registered CHARX archive path
   */
  getCharxArchive(characterId: string): string | undefined {
    return this.charxArchives.get(characterId)
  }

  // =========================================================================

  /**
   * Initialize all asset loaders
   */
  private initializeLoaders(): void {
    // Embedded asset loader
    const embeddedLoader = new EmbeddedAssetLoader()
    this.loaders.set('embedded', embeddedLoader)

    // CC default asset loader
    const ccDefaultLoader = new CcDefaultAssetLoader()
    this.loaders.set('ccdefault', ccDefaultLoader)

    // HTTP/HTTPS asset loader
    const httpLoader = new HttpAssetLoader({
      allowedDomains: this.config.allowedDomains,
      blockedDomains: this.config.blockedDomains,
      retryAttempts: this.config.retryAttempts,
      retryDelay: this.config.retryDelay,
      defaultTimeout: this.config.loadTimeout,
      defaultHeaders: this.config.defaultHeaders
    })
    this.loaders.set('http', httpLoader)
    this.loaders.set('https', httpLoader) // Use same loader for https

    // Data URI loader
    const dataLoader = new DataUriAssetLoader({
      maxDataUriSize: this.config.maxDataUriSize
    })
    this.loaders.set('data', dataLoader)

    logger.debug({
      loaders: Array.from(this.loaders.keys())
    }, 'Initialized asset loaders')
  }

  /**
   * Get the appropriate loader for a URI
   */
  private getLoaderForUri(uri: AssetURI): AssetLoader | null {
    for (const [scheme, loader] of this.loaders) {
      if (loader.canLoad(uri)) {
        return loader
      }
    }
    return null
  }

  /**
   * Create an error result
   */
  private createErrorResult<T extends BaseAsset = BaseAsset>(
    uri: AssetURI,
    code: string,
    message: string
  ): AssetLoadResult<T> {
    return {
      success: false,
      error: {
        code,
        message,
        uri,
        recoverable: false
      },
      loadTime: 0,
      cacheHit: false
    } as AssetLoadResult<T>
  }

  /**
   * Record load start
   */
  private recordLoadStart(uri: AssetURI): void {
    this.activeLoads.add(uri)
    this.loadQueue.push(uri)
  }

  /**
   * Record load end
   */
  private recordLoadEnd(uri: AssetURI): void {
    this.activeLoads.delete(uri)
    this.loadQueue = this.loadQueue.filter(u => u !== uri)
  }

  /**
   * Wait for all active loads to complete
   */
  private async waitForActiveLoads(): Promise<void> {
    while (this.activeLoads.size > 0) {
      await new Promise(resolve => setTimeout(resolve, 100))
    }
  }

  /**
   * Record a metric
   */
  private recordMetric(metric: AssetMetrics): void {
    if (this.metrics && this.config.enableMetrics) {
      this.metrics.recordMetric(metric)
    }
  }

  /**
   * Create metrics aggregator
   */
  private createMetricsAggregator(): MetricsAggregator {
    return {
      recordMetric: (metric: AssetMetrics) => {
        // TODO: Implement metrics aggregation
        logger.debug({ metric }, 'Recorded metric')
      },
      getAverageLoadTime: () => 0,
      getCacheHitRate: () => 0,
      getTotalTransferred: () => 0,
      getMetricsHistory: () => [],
      reset: () => {
        // TODO: Reset metrics
      }
    }
  }

  /**
   * Split array into chunks
   */
  private chunkArray<T>(array: T[], chunkSize: number): T[][] {
    const chunks: T[][] = []
    for (let i = 0; i < array.length; i += chunkSize) {
      chunks.push(array.slice(i, i + chunkSize))
    }
    return chunks
  }
}

/**
 * Create an asset manager instance
 */
export function createAssetManager(config?: AssetManagerConfig): AssetManager {
  return new CCV3AssetManager(config)
}

/**
 * Global asset manager instance
 */
let globalManager: CCV3AssetManager | null = null

export function getGlobalAssetManager(): CCV3AssetManager {
  if (!globalManager) {
    globalManager = new CCV3AssetManager()
  }
  return globalManager
}

export function resetGlobalAssetManager(): void {
  if (globalManager) {
    globalManager.shutdown()
  }
  globalManager = null
}
