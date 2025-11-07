/**
 * Embedded Asset Loader
 *
 * Loads assets from embedded:// URIs in CHARX (ZIP) files.
 * This loader accesses the CHARX archive and extracts assets by their path.
 */

import JSZip from 'jszip'
import pino from 'pino'
import path from 'path'
import type {
  AssetURI,
  EmbeddedURI,
  BaseAsset,
  ImageAsset,
  AudioAsset,
  AssetLoadOptions,
  AssetLoadResult,
  AssetLoadError,
  AssetLoader,
  ImageMetadata,
  AudioMetadata,
  AssetMetrics,
  ASSET_EXTENSIONS
} from './types'
import {
  AssetType,
  ImageFormat,
  AudioFormat,
  getFileExtension,
  getAssetTypeFromExtension,
  isEmbeddedURI
} from './types'

// Configure logger
const logger = pino({
  name: 'ccv3-asset-loader-embedded',
  level: process.env.LOG_LEVEL || 'info'
})

/**
 * CHARX archive cache
 */
interface CharxArchive {
  zip: JSZip
  fileMap: Map<string, JSZip.JSZipObject>
  lastAccessed: number
}

/**
 * CHARX archive cache entry
 */
interface CharxCacheEntry {
  archive: CharxArchive
  uri: string
  size: number
}

/**
 * Embedded Asset Loader Implementation
 */
export class EmbeddedAssetLoader implements AssetLoader {
  private archiveCache: Map<string, CharxCacheEntry> = new Map()
  private defaultMaxCacheSize = 10 // Maximum number of CHARX files to cache
  private defaultCacheTTL = 30 * 60 * 1000 // 30 minutes

  constructor(options?: {
    maxCacheSize?: number
    cacheTTL?: number
  }) {
    const opts = options || {}
    this.defaultMaxCacheSize = opts.maxCacheSize || this.defaultMaxCacheSize
    this.defaultCacheTTL = opts.cacheTTL || this.defaultCacheTTL

    logger.debug({
      maxCacheSize: this.defaultMaxCacheSize,
      cacheTTL: this.defaultCacheTTL
    }, 'Initialized embedded asset loader')
  }

  /**
   * Check if this loader can handle the URI
   */
  canLoad(uri: AssetURI): boolean {
    return isEmbeddedURI(uri)
  }

  /**
   * Load an asset from the CHARX archive
   */
  async load(uri: AssetURI, options?: AssetLoadOptions): Promise<AssetLoadResult> {
    if (!isEmbeddedURI(uri)) {
      return this.createErrorResult(uri, 'INVALID_SCHEME', 'URI is not an embedded:// scheme')
    }

    const startTime = Date.now()
    const opts = {
      validate: true,
      extractMetadata: true,
      ...options
    }

    logger.debug({ uri }, 'Loading embedded asset')

    try {
      // Parse the embedded URI to get the path within the archive
      const assetPath = this.parseEmbeddedPath(uri)

      // Find the CHARX archive
      const charxPath = this.findCharxArchivePath(uri)
      if (!charxPath) {
        return this.createErrorResult(uri, 'ARCHIVE_NOT_FOUND', 'CHARX archive not found or not loaded')
      }

      // Get the archive (from cache or load it)
      const archive = await this.getArchive(charxPath)

      // Find the asset in the archive
      const zipObject = this.findAssetInArchive(archive, assetPath)
      if (!zipObject) {
        return this.createErrorResult(uri, 'ASSET_NOT_FOUND', `Asset not found in archive: ${assetPath}`)
      }

      // Load the asset data
      const assetData = await zipObject.async('nodebuffer')
      const fileExt = path.extname(assetPath).slice(1).toLowerCase()
      const assetType = getAssetTypeFromExtension(fileExt)

      // Create the asset
      const asset = await this.createAsset(uri, assetData, assetType, fileExt, {
        extractMetadata: opts.extractMetadata
      })

      const loadTime = Date.now() - startTime

      logger.debug({
        uri,
        size: asset.size,
        type: asset.type,
        loadTime
      }, 'Successfully loaded embedded asset')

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
      }, 'Failed to load embedded asset')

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
   * Preload multiple assets
   */
  async preload(uris: AssetURI[], options?: AssetLoadOptions): Promise<AssetLoadResult[]> {
    const validUris = uris.filter(uri => isEmbeddedURI(uri))

    if (validUris.length === 0) {
      return []
    }

    logger.debug({ count: validUris.length }, 'Preloading embedded assets')

    // Group URIs by CHARX archive for efficient loading
    const archiveGroups = this.groupByArchive(validUris)

    const results: AssetLoadResult[] = []

    // Load each archive's assets
    for (const [archivePath, archiveUris] of archiveGroups.entries()) {
      try {
        const archive = await this.getArchive(archivePath)
        const archiveResults = await this.loadMultipleFromArchive(archive, archiveUris, options)
        results.push(...archiveResults)
      } catch (error) {
        // Create error results for all URIs in this archive
        for (const uri of archiveUris) {
          results.push(this.createErrorResult(uri, 'ARCHIVE_LOAD_FAILED', 'Failed to load CHARX archive'))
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
   * Validate if an embedded URI is valid
   */
  async validate(uri: AssetURI): Promise<boolean> {
    if (!isEmbeddedURI(uri)) {
      return false
    }

    try {
      const assetPath = this.parseEmbeddedPath(uri)
      const charxPath = this.findCharxArchivePath(uri)

      if (!charxPath) {
        return false
      }

      const archive = await this.getArchive(charxPath)
      const zipObject = this.findAssetInArchive(archive, assetPath)

      return !!zipObject
    } catch (error) {
      logger.debug({ uri, error }, 'Embedded URI validation failed')
      return false
    }
  }

  /**
   * Get the archive cache status
   */
  getCacheStats() {
    return {
      entryCount: this.archiveCache.size,
      maxSize: this.defaultMaxCacheSize,
      oldestEntry: Math.min(...Array.from(this.archiveCache.values()).map(e => e.archive.lastAccessed)),
      newestEntry: Math.max(...Array.from(this.archiveCache.values()).map(e => e.archive.lastAccessed))
    }
  }

  /**
   * Clear the archive cache
   */
  clearCache(): void {
    const count = this.archiveCache.size
    this.archiveCache.clear()
    logger.info({ count }, 'Cleared embedded asset cache')
  }

  // =========================================================================

  /**
   * Parse embedded URI to extract asset path
   */
  private parseEmbeddedPath(uri: EmbeddedURI): string {
    // embedded://path/to/asset.ext
    const pathPart = uri.substring('embedded://'.length)
    // Normalize path separators
    return pathPart.replace(/\\/g, '/')
  }

  /**
   * Find the CHARX archive path for an embedded URI
   */
  private findCharxArchivePath(uri: AssetURI): string | null {
    // TODO: This should be provided by the system when loading the character card
    // For now, we'll need to track which character cards are loaded and their CHARX paths

    // This is a placeholder - in the actual implementation, this would:
    // 1. Look up the character ID from the URI or context
    // 2. Find the associated CHARX file path
    // 3. Return the path to the loaded CHARX archive

    // For now, we'll return null to indicate we need context
    return null
  }

  /**
   * Get or load a CHARX archive
   */
  private async getArchive(charxPath: string): Promise<CharxArchive> {
    // Check cache first
    const cached = this.archiveCache.get(charxPath)
    if (cached) {
      // Update last accessed time
      cached.archive.lastAccessed = Date.now()
      return cached.archive
    }

    // Load the archive
    logger.debug({ charxPath }, 'Loading CHARX archive')

    try {
      // Read and parse the ZIP file
      const fs = await import('fs/promises')
      const zipData = await fs.readFile(charxPath)
      const zip = await JSZip.loadAsync(zipData)

      // Build file map for fast lookups
      const fileMap = new Map<string, JSZip.JSZipObject>()
      zip.forEach((relativePath, file) => {
        fileMap.set(relativePath, file)
      })

      const archive: CharxArchive = {
        zip,
        fileMap,
        lastAccessed: Date.now()
      }

      // Add to cache with LRU eviction if needed
      this.addToCache(charxPath, archive)

      return archive
    } catch (error) {
      throw new Error(`Failed to load CHARX archive: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  /**
   * Find an asset in the archive by path
   */
  private findAssetInArchive(archive: CharxArchive, assetPath: string): JSZip.JSZipObject | null {
    // Try exact match first
    if (archive.fileMap.has(assetPath)) {
      return archive.fileMap.get(assetPath)!
    }

    // Try case-insensitive match
    const lowerAssetPath = assetPath.toLowerCase()
    for (const [path, file] of archive.fileMap) {
      if (path.toLowerCase() === lowerAssetPath) {
        return file
      }
    }

    // Try without leading slash
    const normalizedPath = assetPath.startsWith('/') ? assetPath.slice(1) : assetPath
    if (archive.fileMap.has(normalizedPath)) {
      return archive.fileMap.get(normalizedPath)!
    }

    return null
  }

  /**
   * Create an asset from loaded data
   */
  private async createAsset(
    uri: AssetURI,
    data: Buffer,
    assetType: AssetType,
    fileExt: string,
    options: { extractMetadata: boolean }
  ): Promise<BaseAsset> {
    const baseAsset: BaseAsset = {
      uri,
      type: assetType,
      size: data.length,
      lastModified: Date.now()
    }

    // Extract metadata based on asset type
    if (options.extractMetadata) {
      if (assetType === AssetType.IMAGE) {
        const metadata = await this.extractImageMetadata(data, fileExt)
        return { ...baseAsset, metadata } as ImageAsset
      } else if (assetType === AssetType.AUDIO) {
        const metadata = await this.extractAudioMetadata(data, fileExt)
        return { ...baseAsset, metadata } as AudioAsset
      }
    }

    return baseAsset
  }

  /**
   * Extract image metadata
   */
  private async extractImageMetadata(data: Buffer, fileExt: string): Promise<ImageMetadata> {
    // TODO: Use image metadata extraction library (e.g., image-size, sharp)
    // For now, return basic metadata

    const format = this.getImageFormat(fileExt)
    const hasAlpha = format === ImageFormat.PNG || format === ImageFormat.GIF

    return {
      source: 'embedded://', // Will be set by caller
      loadedAt: Date.now(),
      loadTime: 0, // Will be set by caller
      cacheHit: false,
      format,
      width: 0, // TODO: Extract actual width
      height: 0, // TODO: Extract actual height
      colorSpace: 'sRGB',
      hasAlpha
    }
  }

  /**
   * Extract audio metadata
   */
  private async extractAudioMetadata(data: Buffer, fileExt: string): Promise<AudioMetadata> {
    // TODO: Use audio metadata extraction library (e.g., music-metadata, node-ffprobe)
    // For now, return basic metadata

    const format = this.getAudioFormat(fileExt)

    return {
      source: 'embedded://', // Will be set by caller
      loadedAt: Date.now(),
      loadTime: 0, // Will be set by caller
      cacheHit: false,
      format,
      duration: 0, // TODO: Extract actual duration
      bitrate: 0, // TODO: Extract actual bitrate
      sampleRate: 0, // TODO: Extract actual sample rate
      channels: 0 // TODO: Extract actual channel count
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
   * Group URIs by CHARX archive path
   */
  private groupByArchive(uris: AssetURI[]): Map<string, AssetURI[]> {
    const groups = new Map<string, AssetURI[]>()

    for (const uri of uris) {
      const archivePath = this.findCharxArchivePath(uri)
      if (!archivePath) {
        continue
      }

      if (!groups.has(archivePath)) {
        groups.set(archivePath, [])
      }
      groups.get(archivePath)!.push(uri)
    }

    return groups
  }

  /**
   * Load multiple assets from a single archive
   */
  private async loadMultipleFromArchive(
    archive: CharxArchive,
    uris: AssetURI[],
    options?: AssetLoadOptions
  ): Promise<AssetLoadResult[]> {
    const results: AssetLoadResult[] = []

    // Process each URI
    for (const uri of uris) {
      try {
        const assetPath = this.parseEmbeddedPath(uri as EmbeddedURI)
        const zipObject = this.findAssetInArchive(archive, assetPath)

        if (!zipObject) {
          results.push(this.createErrorResult(uri, 'ASSET_NOT_FOUND', `Asset not found: ${assetPath}`))
          continue
        }

        const assetData = await zipObject.async('nodebuffer')
        const fileExt = path.extname(assetPath).slice(1).toLowerCase()
        const assetType = getAssetTypeFromExtension(fileExt)

        const asset = await this.createAsset(uri, assetData, assetType, fileExt, {
          extractMetadata: options?.extractMetadata ?? true
        })

        results.push({
          success: true,
          asset,
          loadTime: 0, // TODO: Track load time
          cacheHit: false
        })
      } catch (error) {
        results.push(this.createErrorResult(uri, 'LOAD_FAILED', 'Failed to load asset from archive'))
      }
    }

    return results
  }

  /**
   * Add archive to cache with LRU eviction
   */
  private addToCache(charxPath: string, archive: CharxArchive): void {
    // Evict oldest entries if cache is full
    if (this.archiveCache.size >= this.defaultMaxCacheSize) {
      const oldestKey = this.findOldestCacheEntry()
      if (oldestKey) {
        this.archiveCache.delete(oldestKey)
        logger.debug({ charxPath: oldestKey }, 'Evicted archive from cache')
      }
    }

    this.archiveCache.set(charxPath, {
      archive,
      uri: charxPath,
      size: 0 // TODO: Calculate actual size
    })
  }

  /**
   * Find the oldest cache entry for LRU eviction
   */
  private findOldestCacheEntry(): string | null {
    let oldestKey: string | null = null
    let oldestTime = Infinity

    for (const [key, entry] of this.archiveCache) {
      if (entry.archive.lastAccessed < oldestTime) {
        oldestTime = entry.archive.lastAccessed
        oldestKey = key
      }
    }

    return oldestKey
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

  /**
   * Get error code from error object
   */
  private getErrorCode(error: unknown): string {
    if (error instanceof Error) {
      const message = error.message.toLowerCase()
      if (message.includes('not found')) return 'ASSET_NOT_FOUND'
      if (message.includes('corrupted') || message.includes('invalid')) return 'CORRUPTED_ASSET'
      if (message.includes('permission')) return 'ACCESS_DENIED'
      if (message.includes('timeout')) return 'TIMEOUT'
      return 'LOAD_FAILED'
    }
    return 'UNKNOWN_ERROR'
  }

  /**
   * Check if error is recoverable (can retry)
   */
  private isRecoverableError(error: unknown): boolean {
    // TODO: Implement proper error classification
    return true
  }
}

/**
 * Create an embedded asset loader instance
 */
export function createEmbeddedAssetLoader(options?: {
  maxCacheSize?: number
  cacheTTL?: number
}): EmbeddedAssetLoader {
  return new EmbeddedAssetLoader(options)
}

/**
 * Global embedded asset loader instance
 */
let globalLoader: EmbeddedAssetLoader | null = null

export function getGlobalEmbeddedAssetLoader(): EmbeddedAssetLoader {
  if (!globalLoader) {
    globalLoader = new EmbeddedAssetLoader()
  }
  return globalLoader
}

export function resetGlobalEmbeddedAssetLoader(): void {
  globalLoader = null
}
