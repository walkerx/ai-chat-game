/**
 * HTTP/HTTPS Asset Loader
 *
 * Loads assets from HTTP and HTTPS URIs.
 * Supports custom headers, timeouts, retries, and security validation.
 */

import pino from 'pino'
import { URL } from 'url'
import type {
  AssetURI,
  HttpURI,
  HttpsURI,
  BaseAsset,
  ImageAsset,
  AudioAsset,
  AssetLoadOptions,
  AssetLoadResult,
  AssetLoadError,
  AssetLoader
} from './types'
import {
  AssetType,
  ImageFormat,
  AudioFormat,
  isHttpURI,
  isHttpsURI,
  getFileExtension,
  getAssetTypeFromExtension
} from './types'

// Configure logger
const logger = pino({
  name: 'ccv3-asset-loader-http',
  level: process.env.LOG_LEVEL || 'info'
})

/**
 * HTTP request configuration
 */
interface HttpRequestConfig {
  method: 'GET' | 'HEAD'
  headers: Record<string, string>
  timeout: number
  redirect: 'follow' | 'error' | 'manual'
}

/**
 * HTTP response
 */
interface HttpResponse {
  ok: boolean
  status: number
  statusText: string
  headers: Headers
  body: ArrayBuffer
  contentType: string
  contentLength: number
  redirected: boolean
}

/**
 * HTTP Asset Loader with security and performance features
 */
export class HttpAssetLoader implements AssetLoader {
  private allowedDomains: Set<string> = new Set()
  private blockedDomains: Set<string> = new Set()
  private retryAttempts: number
  private retryDelay: number
  private defaultTimeout: number
  private defaultHeaders: Record<string, string>
  private responseCache: Map<string, { response: HttpResponse; timestamp: number; ttl: number }> = new Map()
  private maxCacheSize: number
  private maxCacheTTL: number

  constructor(options?: {
    allowedDomains?: string[]
    blockedDomains?: string[]
    retryAttempts?: number
    retryDelay?: number
    defaultTimeout?: number
    defaultHeaders?: Record<string, string>
    maxCacheSize?: number
    maxCacheTTL?: number
  }) {
    const opts = options || {}
    this.allowedDomains = new Set(opts.allowedDomains || [])
    this.blockedDomains = new Set(opts.blockedDomains || [
      'localhost',
      '127.0.0.1',
      '0.0.0.0',
      '::1',
      '10.',
      '192.168.',
      '172.'
    ]) // Block private IPs by default
    this.retryAttempts = opts.retryAttempts || 3
    this.retryDelay = opts.retryDelay || 1000
    this.defaultTimeout = opts.defaultTimeout || 10000
    this.defaultHeaders = {
      'User-Agent': 'CCV3-Asset-Loader/1.0',
      'Accept': '*/*',
      ...opts.defaultHeaders
    }
    this.maxCacheSize = opts.maxCacheSize || 50
    this.maxCacheTTL = opts.maxCacheTTL || 5 * 60 * 1000 // 5 minutes

    logger.debug({
      allowedDomainsCount: this.allowedDomains.size,
      blockedDomainsCount: this.blockedDomains.size,
      retryAttempts: this.retryAttempts,
      defaultTimeout: this.defaultTimeout
    }, 'Initialized HTTP/HTTPS asset loader')
  }

  /**
   * Check if this loader can handle the URI
   */
  canLoad(uri: AssetURI): boolean {
    return isHttpURI(uri) || isHttpsURI(uri)
  }

  /**
   * Load an asset from HTTP/HTTPS
   */
  async load(uri: AssetURI, options?: AssetLoadOptions): Promise<AssetLoadResult> {
    if (!this.canLoad(uri)) {
      return this.createErrorResult(uri, 'INVALID_SCHEME', 'URI is not an HTTP/HTTPS scheme')
    }

    const startTime = Date.now()
    const opts = {
      validate: true,
      extractMetadata: true,
      timeout: this.defaultTimeout,
      headers: { ...this.defaultHeaders },
      ...options
    }

    logger.debug({ uri }, 'Loading HTTP/HTTPS asset')

    try {
      // Security check
      const securityCheck = this.validateSecurity(uri)
      if (!securityCheck.allowed) {
        return this.createErrorResult(uri, 'SECURITY_VIOLATION', securityCheck.reason || 'Domain not allowed')
      }

      // Parse the URL
      const url = new URL(uri)

      // Check cache first (if enabled)
      if (options?.cache !== false) {
        const cached = this.getFromCache(uri)
        if (cached) {
          const loadTime = Date.now() - startTime
          logger.debug({ uri, loadTime }, 'Loaded HTTP asset from cache')

          const asset = await this.createAssetFromResponse(uri, cached, opts.extractMetadata)
          if (asset) {
            return {
              success: true,
              asset,
              loadTime,
              cacheHit: true
            }
          }
        }
      }

      // Make HTTP request with retries
      const response = await this.fetchWithRetry(url, opts, this.retryAttempts)

      if (!response.ok) {
        return this.createErrorResult(
          uri,
          'HTTP_ERROR',
          `HTTP request failed: ${response.status} ${response.statusText}`
        )
      }

      // Validate content type
      if (opts.validate) {
        const validation = this.validateContentType(response.contentType, uri)
        if (!validation.valid) {
          return this.createErrorResult(uri, 'INVALID_CONTENT_TYPE', validation.reason || 'Invalid content type')
        }
      }

      // Create asset from response
      const asset = await this.createAssetFromResponse(uri, response, opts.extractMetadata)

      if (!asset) {
        return this.createErrorResult(uri, 'ASSET_CREATION_FAILED', 'Failed to create asset from response')
      }

      // Cache the response
      this.addToCache(uri, response, opts.timeout || this.defaultTimeout)

      const loadTime = Date.now() - startTime

      logger.info({
        uri,
        size: asset.size,
        type: asset.type,
        contentType: response.contentType,
        loadTime,
        networkTime: loadTime // Approximate
      }, 'Successfully loaded HTTP/HTTPS asset')

      return {
        success: true,
        asset,
        loadTime,
        cacheHit: false
      }
    } catch (error) {
      const loadTime = Date.now() - startTime
      const errorCode = this.getErrorCode(error)
      const errorMessage = error instanceof Error ? error.message : 'Unknown error'

      logger.error({
        uri,
        error: errorMessage,
        code: errorCode,
        loadTime
      }, 'Failed to load HTTP/HTTPS asset')

      return {
        success: false,
        error: {
          code: errorCode,
          message: errorMessage,
          uri,
          cause: error instanceof Error ? error : undefined,
          recoverable: this.isRecoverableError(error)
        },
        loadTime,
        cacheHit: false
      }
    }
  }

  /**
   * Preload multiple HTTP/HTTPS assets
   */
  async preload(uris: AssetURI[], options?: AssetLoadOptions): Promise<AssetLoadResult[]> {
    const validUris = uris.filter(uri => this.canLoad(uri))

    if (validUris.length === 0) {
      return []
    }

    logger.debug({ count: validUris.length }, 'Preloading HTTP/HTTPS assets')

    const results: AssetLoadResult[] = []

    // Load assets in parallel with a concurrency limit
    const concurrencyLimit = 5
    const chunks = this.chunkArray(validUris, concurrencyLimit)

    for (const chunk of chunks) {
      const chunkPromises = chunk.map(uri => this.load(uri, { ...options, cache: true }))
      const chunkResults = await Promise.allSettled(chunkPromises)

      for (const result of chunkResults) {
        if (result.status === 'fulfilled') {
          results.push(result.value)
        } else {
          results.push({
            success: false,
            error: {
              code: 'PRELOAD_ERROR',
              message: result.reason?.message || 'Preload failed',
              uri: '' as AssetURI, // Will be set if available
              recoverable: false
            },
            loadTime: 0,
            cacheHit: false
          })
        }
      }
    }

    logger.debug({
      total: uris.length,
      success: results.filter(r => r.success).length,
      failed: results.filter(r => !r.success).length
    }, 'Preloading complete')

    return results
  }

  /**
   * Validate if a URI can be loaded
   */
  async validate(uri: AssetURI): Promise<boolean> {
    if (!this.canLoad(uri)) {
      return false
    }

    const securityCheck = this.validateSecurity(uri)
    if (!securityCheck.allowed) {
      return false
    }

    try {
      const url = new URL(uri)
      const config: HttpRequestConfig = {
        method: 'HEAD',
        headers: this.defaultHeaders,
        timeout: 5000,
        redirect: 'follow'
      }

      const response = await this.makeRequest(url, config)
      return response.ok
    } catch (error) {
      logger.debug({ uri, error }, 'HTTP URI validation failed')
      return false
    }
  }

  /**
   * Get cache statistics
   */
  getCacheStats() {
    const entries = Array.from(this.responseCache.entries())
    const totalSize = entries.reduce((sum, [uri, cache]) => sum + cache.response.contentLength, 0)

    return {
      entryCount: entries.length,
      hitCount: 0, // TODO: Track hit count
      missCount: 0, // TODO: Track miss count
      hitRate: 0, // TODO: Calculate hit rate
      totalSize,
      maxSize: this.maxCacheSize * 1024 * 1024, // Approximate
      oldestEntry: entries.length > 0
        ? Math.min(...entries.map(([_, cache]) => cache.timestamp))
        : undefined,
      newestEntry: entries.length > 0
        ? Math.max(...entries.map(([_, cache]) => cache.timestamp))
        : undefined
    }
  }

  /**
   * Clear the response cache
   */
  clearCache(): void {
    const count = this.responseCache.size
    this.responseCache.clear()
    logger.info({ count }, 'Cleared HTTP asset cache')
  }

  /**
   * Update allowed domains
   */
  updateAllowedDomains(domains: string[]): void {
    this.allowedDomains = new Set(domains)
    logger.info({ count: domains.length }, 'Updated allowed domains')
  }

  /**
   * Update blocked domains
   */
  updateBlockedDomains(domains: string[]): void {
    this.blockedDomains = new Set(domains)
    logger.info({ count: domains.length }, 'Updated blocked domains')
  }

  // =========================================================================

  /**
   * Validate security constraints
   */
  private validateSecurity(uri: AssetURI): { allowed: boolean; reason?: string } {
    try {
      const url = new URL(uri)
      const hostname = url.hostname.toLowerCase()

      // Check if hostname is explicitly blocked
      for (const blocked of this.blockedDomains) {
        if (this.matchDomain(hostname, blocked)) {
          return { allowed: false, reason: `Domain is blocked: ${hostname}` }
        }
      }

      // If we have an allowlist, check it
      if (this.allowedDomains.size > 0) {
        let allowed = false
        for (const allowedDomain of this.allowedDomains) {
          if (this.matchDomain(hostname, allowedDomain)) {
            allowed = true
            break
          }
        }
        if (!allowed) {
          return { allowed: false, reason: `Domain not in allowlist: ${hostname}` }
        }
      }

      // Check for IP addresses in private ranges
      if (this.isPrivateIP(hostname)) {
        return { allowed: false, reason: `Private IP address not allowed: ${hostname}` }
      }

      return { allowed: true }
    } catch (error) {
      return { allowed: false, reason: 'Invalid URI' }
    }
  }

  /**
   * Check if a domain matches a pattern
   */
  private matchDomain(hostname: string, pattern: string): boolean {
    if (pattern === '*') return true
    if (pattern.startsWith('*.')) {
      const suffix = pattern.slice(2)
      return hostname === suffix || hostname.endsWith('.' + suffix)
    }
    return hostname === pattern
  }

  /**
   * Check if hostname is a private IP
   */
  private isPrivateIP(hostname: string): boolean {
    // Simple check for private IP ranges
    const privatePatterns = [
      /^localhost$/i,
      /^127\./,
      /^10\./,
      /^192\.168\./,
      /^172\.(1[6-9]|2[0-9]|3[0-1])\./,
      /^::1$/,
      /^fc00:/,
      /^fe80:/
    ]

    return privatePatterns.some(pattern => pattern.test(hostname))
  }

  /**
   * Validate content type
   */
  private validateContentType(contentType: string, uri: AssetURI): { valid: boolean; reason?: string } {
    if (!contentType) {
      return { valid: true } // Some servers don't send content-type
    }

    const lowerType = contentType.toLowerCase()
    const fileExt = getFileExtension(uri)
    const assetType = getAssetTypeFromExtension(fileExt)

    // Check if content type matches expected type
    if (assetType === 'image' && !lowerType.startsWith('image/')) {
      return { valid: false, reason: `Expected image/* but got ${contentType}` }
    }
    if (assetType === 'audio' && !lowerType.startsWith('audio/')) {
      return { valid: false, reason: `Expected audio/* but got ${contentType}` }
    }

    return { valid: true }
  }

  /**
   * Fetch with retry logic
   */
  private async fetchWithRetry(
    url: URL,
    options: AssetLoadOptions,
    attempts: number
  ): Promise<HttpResponse> {
    let lastError: Error

    for (let i = 0; i < attempts; i++) {
      try {
        const config: HttpRequestConfig = {
          method: 'GET',
          headers: options.headers || this.defaultHeaders,
          timeout: options.timeout || this.defaultTimeout,
          redirect: 'follow'
        }

        const response = await this.makeRequest(url, config)
        return response
      } catch (error) {
        lastError = error instanceof Error ? error : new Error('Unknown error')

        // Don't retry on certain errors
        if (this.isNonRetryableError(error)) {
          throw error
        }

        if (i < attempts - 1) {
          const delay = this.retryDelay * Math.pow(2, i) // Exponential backoff
          logger.warn({
            uri: url.toString(),
            attempt: i + 1,
            maxAttempts: attempts,
            delay
          }, 'HTTP request failed, retrying')
          await this.sleep(delay)
        }
      }
    }

    throw lastError!
  }

  /**
   * Make HTTP request
   */
  private async makeRequest(url: URL, config: HttpRequestConfig): Promise<HttpResponse> {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), config.timeout)

    try {
      const response = await fetch(url.toString(), {
        method: config.method,
        headers: config.headers,
        redirect: config.redirect,
        signal: controller.signal
      })

      const contentType = response.headers.get('content-type') || ''
      const contentLength = parseInt(response.headers.get('content-length') || '0', 10)

      const body = await response.arrayBuffer()

      clearTimeout(timeoutId)

      return {
        ok: response.ok,
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
        body,
        contentType,
        contentLength,
        redirected: response.redirected
      }
    } catch (error) {
      clearTimeout(timeoutId)
      throw error
    }
  }

  /**
   * Create asset from HTTP response
   */
  private async createAssetFromResponse(
    uri: AssetURI,
    response: HttpResponse,
    extractMetadata: boolean
  ): Promise<BaseAsset | null> {
    const data = Buffer.from(response.body)
    const fileExt = getFileExtension(uri)
    const assetType = getAssetTypeFromExtension(fileExt)

    const baseAsset: BaseAsset = {
      uri,
      type: assetType,
      size: data.length,
      lastModified: Date.now()
    }

    if (extractMetadata) {
      if (assetType === AssetType.IMAGE) {
        const metadata = await this.extractImageMetadata(data, fileExt, response)
        return { ...baseAsset, metadata } as ImageAsset
      } else if (assetType === AssetType.AUDIO) {
        const metadata = await this.extractAudioMetadata(data, fileExt, response)
        return { ...baseAsset, metadata } as AudioAsset
      }
    }

    return baseAsset
  }

  /**
   * Extract image metadata
   */
  private async extractImageMetadata(data: Buffer, fileExt: string, response: HttpResponse): Promise<any> {
    // TODO: Use image metadata extraction library
    // For now, return basic metadata from response

    const format = this.getImageFormat(fileExt)
    const hasAlpha = format === ImageFormat.PNG || format === ImageFormat.GIF
    const contentType = response.contentType

    return {
      source: response.headers.get('etag') || 'http://',
      loadedAt: Date.now(),
      loadTime: 0,
      cacheHit: false,
      format,
      width: 0, // TODO: Extract actual width
      height: 0, // TODO: Extract actual height
      colorSpace: 'sRGB',
      hasAlpha,
      httpHeaders: {
        'content-type': response.contentType,
        'content-length': response.contentLength.toString(),
        'etag': response.headers.get('etag') || undefined,
        'last-modified': response.headers.get('last-modified') || undefined
      }
    }
  }

  /**
   * Extract audio metadata
   */
  private async extractAudioMetadata(data: Buffer, fileExt: string, response: HttpResponse): Promise<any> {
    // TODO: Use audio metadata extraction library
    // For now, return basic metadata from response

    const format = this.getAudioFormat(fileExt)

    return {
      source: response.headers.get('etag') || 'http://',
      loadedAt: Date.now(),
      loadTime: 0,
      cacheHit: false,
      format,
      duration: 0, // TODO: Extract actual duration
      bitrate: 0, // TODO: Extract actual bitrate
      sampleRate: 0, // TODO: Extract actual sample rate
      channels: 0, // TODO: Extract actual channel count
      httpHeaders: {
        'content-type': response.contentType,
        'content-length': response.contentLength.toString(),
        'etag': response.headers.get('etag') || undefined,
        'last-modified': response.headers.get('last-modified') || undefined
      }
    }
  }

  /**
   * Get image format from file extension
   */
  private getImageFormat(fileExt: string): ImageFormat {
    const ext = fileExt.toLowerCase()
    switch (ext) {
      case 'png': return ImageFormat.PNG
      case 'jpg':
      case 'jpeg': return ImageFormat.JPG
      case 'gif': return ImageFormat.GIF
      case 'webp': return ImageFormat.WEBP
      case 'svg': return ImageFormat.SVG
      case 'bmp': return ImageFormat.BMP
      case 'ico': return ImageFormat.ICO
      default: return ImageFormat.PNG
    }
  }

  /**
   * Get audio format from file extension
   */
  private getAudioFormat(fileExt: string): AudioFormat {
    const ext = fileExt.toLowerCase()
    switch (ext) {
      case 'mp3': return AudioFormat.MP3
      case 'wav': return AudioFormat.WAV
      case 'ogg': return AudioFormat.OGG
      case 'aac': return AudioFormat.AAC
      case 'flac': return AudioFormat.FLAC
      case 'm4a': return AudioFormat.M4A
      default: return AudioFormat.MP3
    }
  }

  /**
   * Get response from cache
   */
  private getFromCache(uri: AssetURI): HttpResponse | null {
    const cached = this.responseCache.get(uri)
    if (cached) {
      // Check if expired
      if (Date.now() - cached.timestamp > cached.ttl) {
        this.responseCache.delete(uri)
        return null
      }
      return cached.response
    }
    return null
  }

  /**
   * Add response to cache
   */
  private addToCache(uri: AssetURI, response: HttpResponse, ttl: number): void {
    // Evict if cache is full
    if (this.responseCache.size >= this.maxCacheSize) {
      const oldestKey = this.findOldestCacheEntry()
      if (oldestKey) {
        this.responseCache.delete(oldestKey)
      }
    }

    this.responseCache.set(uri, {
      response,
      timestamp: Date.now(),
      ttl
    })
  }

  /**
   * Find oldest cache entry
   */
  private findOldestCacheEntry(): string | null {
    let oldestKey: string | null = null
    let oldestTime = Infinity

    for (const [key, cache] of this.responseCache) {
      if (cache.timestamp < oldestTime) {
        oldestTime = cache.timestamp
        oldestKey = key
      }
    }

    return oldestKey
  }

  /**
   * Check if error is non-retryable
   */
  private isNonRetryableError(error: unknown): boolean {
    if (error instanceof Error) {
      const message = error.message.toLowerCase()
      // Don't retry on 4xx errors (client errors)
      if (message.includes('401') || message.includes('403') || message.includes('404')) {
        return true
      }
      if (message.includes('network') || message.includes('timeout')) {
        return false // Retry on network errors
      }
    }
    return false
  }

  /**
   * Get error code from error
   */
  private getErrorCode(error: unknown): string {
    if (error instanceof Error) {
      const message = error.message.toLowerCase()
      if (message.includes('timeout')) return 'TIMEOUT'
      if (message.includes('network')) return 'NETWORK_ERROR'
      if (message.includes('abort')) return 'ABORTED'
      if (message.includes('security')) return 'SECURITY_VIOLATION'
      return 'HTTP_ERROR'
    }
    return 'UNKNOWN_ERROR'
  }

  /**
   * Check if error is recoverable
   */
  private isRecoverableError(error: unknown): boolean {
    return !this.isNonRetryableError(error)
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

  /**
   * Sleep for a given duration
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms))
  }

  /**
   * Create an error result
   */
  private createErrorResult(
    uri: AssetURI,
    code: string,
    message: string,
    cause?: Error
  ): AssetLoadResult {
    return {
      success: false,
      error: {
        code,
        message,
        uri,
        cause,
        recoverable: this.isRecoverableError({ code, message } as any)
      },
      loadTime: 0,
      cacheHit: false
    }
  }
}

/**
 * Create an HTTP asset loader instance
 */
export function createHttpAssetLoader(options?: {
  allowedDomains?: string[]
  blockedDomains?: string[]
  retryAttempts?: number
  retryDelay?: number
  defaultTimeout?: number
  defaultHeaders?: Record<string, string>
  maxCacheSize?: number
  maxCacheTTL?: number
}): HttpAssetLoader {
  return new HttpAssetLoader(options)
}

/**
 * Global HTTP asset loader instance
 */
let globalLoader: HttpAssetLoader | null = null

export function getGlobalHttpAssetLoader(): HttpAssetLoader {
  if (!globalLoader) {
    globalLoader = new HttpAssetLoader()
  }
  return globalLoader
}

export function resetGlobalHttpAssetLoader(): void {
  globalLoader = null
}
