/**
 * CC Default Asset Loader
 *
 * Loads assets from ccdefault: URIs which reference built-in default assets.
 * These are common assets bundled with the system (default avatars, backgrounds, etc.)
 */

import pino from 'pino'
import path from 'path'
import fs from 'fs/promises'
import type {
  AssetURI,
  CcDefaultURI,
  BaseAsset,
  ImageAsset,
  AudioAsset,
  AssetLoadOptions,
  AssetLoadResult,
  AssetLoadError,
  AssetLoader,
  CharacterAssetType,
  ASSET_EXTENSIONS
} from './types'
import {
  AssetType,
  ImageFormat,
  AudioFormat,
  getFileExtension,
  getAssetTypeFromExtension,
  isCcDefaultURI
} from './types'

// Configure logger
const logger = pino({
  name: 'ccv3-asset-loader-ccdefault',
  level: process.env.LOG_LEVEL || 'info'
})

/**
 * Default asset manifest
 */
interface DefaultAssetManifest {
  [key: string]: {
    path: string
    type: AssetType
    format?: string
    description?: string
    tags?: string[]
  }
}

/**
 * Built-in default asset definitions
 */
const DEFAULT_ASSETS: DefaultAssetManifest = {
  // Default Avatars
  'default_avatar.png': {
    path: 'assets/default/avatar.png',
    type: AssetType.IMAGE,
    format: 'png',
    description: 'Default character avatar',
    tags: ['avatar', 'icon', 'default']
  },
  'default_user_icon.png': {
    path: 'assets/default/user_icon.png',
    type: AssetType.IMAGE,
    format: 'png',
    description: 'Default user icon',
    tags: ['user', 'icon', 'default']
  },

  // Default Backgrounds
  'default_bg.jpg': {
    path: 'assets/default/background.jpg',
    type: AssetType.IMAGE,
    format: 'jpg',
    description: 'Default background image',
    tags: ['background', 'default']
  },
  'default_bg.png': {
    path: 'assets/default/background.png',
    type: AssetType.IMAGE,
    format: 'png',
    description: 'Default background image (PNG)',
    tags: ['background', 'default']
  },

  // Default Emotion Icons
  'default_emotion_happy.png': {
    path: 'assets/default/emotions/happy.png',
    type: AssetType.IMAGE,
    format: 'png',
    description: 'Default happy emotion',
    tags: ['emotion', 'happy', 'default']
  },
  'default_emotion_sad.png': {
    path: 'assets/default/emotions/sad.png',
    type: AssetType.IMAGE,
    format: 'png',
    description: 'Default sad emotion',
    tags: ['emotion', 'sad', 'default']
  },
  'default_emotion_angry.png': {
    path: 'assets/default/emotions/angry.png',
    type: AssetType.IMAGE,
    format: 'png',
    description: 'Default angry emotion',
    tags: ['emotion', 'angry', 'default']
  },
  'default_emotion_surprised.png': {
    path: 'assets/default/emotions/surprised.png',
    type: AssetType.IMAGE,
    format: 'png',
    description: 'Default surprised emotion',
    tags: ['emotion', 'surprised', 'default']
  },

  // Default Audio
  'default_greeting.mp3': {
    path: 'assets/default/audio/greeting.mp3',
    type: AssetType.AUDIO,
    format: 'mp3',
    description: 'Default greeting sound',
    tags: ['audio', 'greeting', 'default']
  },
  'default_farewell.mp3': {
    path: 'assets/default/audio/farewell.mp3',
    type: AssetType.AUDIO,
    format: 'mp3',
    description: 'Default farewell sound',
    tags: ['audio', 'farewell', 'default']
  }
}

/**
 * CC Default Asset Loader Implementation
 */
export class CcDefaultAssetLoader implements AssetLoader {
  private assetBasePath: string
  private manifest: DefaultAssetManifest
  private assetCache: Map<string, BaseAsset> = new Map()
  private lastAccessed: Map<string, number> = new Map()
  private maxCacheSize: number
  private maxCacheEntries: number

  constructor(options?: {
    assetBasePath?: string
    manifest?: DefaultAssetManifest
    maxCacheSize?: number // in bytes
    maxCacheEntries?: number
  }) {
    this.assetBasePath = options?.assetBasePath || this.getDefaultAssetPath()
    this.manifest = options?.manifest || DEFAULT_ASSETS
    this.maxCacheSize = options?.maxCacheSize || 10 * 1024 * 1024 // 10MB
    this.maxCacheEntries = options?.maxCacheEntries || 100

    logger.debug({
      assetBasePath: this.assetBasePath,
      maxCacheSize: this.maxCacheSize,
      maxCacheEntries: this.maxCacheEntries,
      assetCount: Object.keys(this.manifest).length
    }, 'Initialized CC default asset loader')
  }

  /**
   * Check if this loader can handle the URI
   */
  canLoad(uri: AssetURI): boolean {
    return isCcDefaultURI(uri)
  }

  /**
   * Load a default asset
   */
  async load(uri: AssetURI, options?: AssetLoadOptions): Promise<AssetLoadResult> {
    if (!isCcDefaultURI(uri)) {
      return this.createErrorResult(uri, 'INVALID_SCHEME', 'URI is not a ccdefault: scheme')
    }

    const startTime = Date.now()
    const opts = {
      validate: true,
      extractMetadata: true,
      ...options
    }

    logger.debug({ uri }, 'Loading CC default asset')

    try {
      // Parse the URI to get the asset key
      const assetKey = this.parseAssetKey(uri)

      // Check if the asset is in our manifest
      if (!this.manifest[assetKey]) {
        return this.createErrorResult(uri, 'ASSET_NOT_FOUND', `Default asset not found: ${assetKey}`)
      }

      // Get the asset definition
      const assetDef = this.manifest[assetKey]

      // Check cache first
      const cached = this.getFromCache(uri)
      if (cached) {
        const loadTime = Date.now() - startTime
        logger.debug({ uri, loadTime }, 'Loaded default asset from cache')

        return {
          success: true,
          asset: cached,
          loadTime,
          cacheHit: true
        }
      }

      // Build the file path
      const filePath = path.join(this.assetBasePath, assetDef.path)

      // Load the asset file
      let data: Buffer
      try {
        data = await fs.readFile(filePath)
      } catch (error) {
        if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
          return this.createErrorResult(uri, 'FILE_NOT_FOUND', `Default asset file not found: ${filePath}`)
        }
        throw error
      }

      // Create the asset
      const fileExt = path.extname(filePath).slice(1).toLowerCase()
      const assetType = getAssetTypeFromExtension(fileExt)

      const asset = await this.createAsset(uri, data, assetType, fileExt, assetDef, {
        extractMetadata: opts.extractMetadata
      })

      // Cache the asset
      this.addToCache(uri, asset)

      const loadTime = Date.now() - startTime

      logger.debug({
        uri,
        filePath,
        size: asset.size,
        type: asset.type,
        loadTime
      }, 'Successfully loaded CC default asset')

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
      }, 'Failed to load CC default asset')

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
   * Preload multiple default assets
   */
  async preload(uris: AssetURI[], options?: AssetLoadOptions): Promise<AssetLoadResult[]> {
    const validUris = uris.filter(uri => isCcDefaultURI(uri))

    if (validUris.length === 0) {
      return []
    }

    logger.debug({ count: validUris.length }, 'Preloading CC default assets')

    const results: AssetLoadResult[] = []

    // Load assets in parallel
    const loadPromises = validUris.map(uri => this.load(uri, options))
    const loadedResults = await Promise.all(loadPromises)

    results.push(...loadedResults)

    logger.debug({
      total: uris.length,
      success: results.filter(r => r.success).length,
      failed: results.filter(r => !r.success).length
    }, 'Preloading complete')

    return results
  }

  /**
   * Validate if a default URI is valid
   */
  async validate(uri: AssetURI): Promise<boolean> {
    if (!isCcDefaultURI(uri)) {
      return false
    }

    const assetKey = this.parseAssetKey(uri)
    return !!this.manifest[assetKey]
  }

  /**
   * List all available default assets
   */
  listAvailableAssets(): string[] {
    return Object.keys(this.manifest)
  }

  /**
   * Get default asset metadata
   */
  getAssetMetadata(uri: AssetURI): { key: string; def: any } | null {
    if (!isCcDefaultURI(uri)) {
      return null
    }

    const assetKey = this.parseAssetKey(uri)
    const def = this.manifest[assetKey]

    if (!def) {
      return null
    }

    return { key: assetKey, def }
  }

  /**
   * Get cache statistics
   */
  getCacheStats() {
    const entries = Array.from(this.assetCache.entries())
    const totalSize = entries.reduce((sum, [uri, asset]) => sum + asset.size, 0)

    return {
      entryCount: entries.length,
      hitCount: 0, // TODO: Track hit count
      missCount: 0, // TODO: Track miss count
      hitRate: 0, // TODO: Calculate hit rate
      totalSize,
      maxSize: this.maxCacheSize,
      oldestEntry: entries.length > 0
        ? Math.min(...Array.from(this.lastAccessed.values()))
        : undefined,
      newestEntry: entries.length > 0
        ? Math.max(...Array.from(this.lastAccessed.values()))
        : undefined
    }
  }

  /**
   * Clear the asset cache
   */
  clearCache(): void {
    const count = this.assetCache.size
    this.assetCache.clear()
    this.lastAccessed.clear()
    logger.info({ count }, 'Cleared CC default asset cache')
  }

  /**
   * Update the manifest with new default assets
   */
  updateManifest(manifest: DefaultAssetManifest): void {
    this.manifest = { ...this.manifest, ...manifest }
    logger.info({
      totalAssets: Object.keys(this.manifest).length
    }, 'Updated CC default asset manifest')
  }

  // =========================================================================

  /**
   * Parse the asset key from a ccdefault: URI
   */
  private parseAssetKey(uri: CcDefaultURI): string {
    // ccdefault:default_avatar.png -> default_avatar.png
    return uri.substring('ccdefault:'.length)
  }

  /**
   * Get the default asset base path
   */
  private getDefaultAssetPath(): string {
    // Try to find the assets directory relative to the module
    // In production, this would be the installed package assets
    // In development, it would be the source assets directory

    const possiblePaths = [
      path.join(process.cwd(), 'assets', 'default'),
      path.join(__dirname, '..', '..', '..', 'assets', 'default'),
      path.join(process.cwd(), 'src', 'lib', 'ccv3', 'assets', 'default')
    ]

    // For now, return the first path - in production this would be resolved at runtime
    return possiblePaths[0] || 'assets/default'
  }

  /**
   * Create an asset from loaded data
   */
  private async createAsset(
    uri: AssetURI,
    data: Buffer,
    assetType: AssetType,
    fileExt: string,
    assetDef: any,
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
        const metadata = await this.extractImageMetadata(data, fileExt, assetDef)
        return { ...baseAsset, metadata } as ImageAsset
      } else if (assetType === AssetType.AUDIO) {
        const metadata = await this.extractAudioMetadata(data, fileExt, assetDef)
        return { ...baseAsset, metadata } as AudioAsset
      }
    }

    return baseAsset
  }

  /**
   * Extract image metadata
   */
  private async extractImageMetadata(data: Buffer, fileExt: string, assetDef: any): Promise<any> {
    // TODO: Use image metadata extraction library
    // For now, return basic metadata

    const format = this.getImageFormat(fileExt)
    const hasAlpha = format === ImageFormat.PNG || format === ImageFormat.GIF

    return {
      source: 'ccdefault:', // Will be set by caller
      loadedAt: Date.now(),
      loadTime: 0, // Will be set by caller
      cacheHit: false,
      format,
      width: 0, // TODO: Extract actual width
      height: 0, // TODO: Extract actual height
      colorSpace: 'sRGB',
      hasAlpha,
      description: assetDef.description,
      tags: assetDef.tags
    }
  }

  /**
   * Extract audio metadata
   */
  private async extractAudioMetadata(data: Buffer, fileExt: string, assetDef: any): Promise<any> {
    // TODO: Use audio metadata extraction library
    // For now, return basic metadata

    const format = this.getAudioFormat(fileExt)

    return {
      source: 'ccdefault:', // Will be set by caller
      loadedAt: Date.now(),
      loadTime: 0, // Will be set by caller
      cacheHit: false,
      format,
      duration: 0, // TODO: Extract actual duration
      bitrate: 0, // TODO: Extract actual bitrate
      sampleRate: 0, // TODO: Extract actual sample rate
      channels: 0, // TODO: Extract actual channel count
      description: assetDef.description,
      tags: assetDef.tags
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
   * Get asset from cache
   */
  private getFromCache(uri: AssetURI): BaseAsset | null {
    const cached = this.assetCache.get(uri)
    if (cached) {
      this.lastAccessed.set(uri, Date.now())
      return cached
    }
    return null
  }

  /**
   * Add asset to cache with LRU eviction
   */
  private addToCache(uri: AssetURI, asset: BaseAsset): void {
    // Check cache size limits
    if (this.assetCache.size >= this.maxCacheEntries) {
      this.evictLRU()
    }

    this.assetCache.set(uri, asset)
    this.lastAccessed.set(uri, Date.now())
  }

  /**
   * Evict least recently used asset
   */
  private evictLRU(): void {
    let oldestUri: string | null = null
    let oldestTime = Infinity

    for (const [uri, lastAccess] of this.lastAccessed) {
      if (lastAccess < oldestTime) {
        oldestTime = lastAccess
        oldestUri = uri
      }
    }

    if (oldestUri) {
      this.assetCache.delete(oldestUri)
      this.lastAccessed.delete(oldestUri)
      logger.debug({ uri: oldestUri }, 'Evicted default asset from cache')
    }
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
      if (message.includes('enoent')) return 'FILE_NOT_FOUND'
      if (message.includes('permission')) return 'ACCESS_DENIED'
      if (message.includes('corrupted')) return 'CORRUPTED_ASSET'
      if (message.includes('timeout')) return 'TIMEOUT'
      return 'LOAD_FAILED'
    }
    return 'UNKNOWN_ERROR'
  }

  /**
   * Check if error is recoverable
   */
  private isRecoverableError(error: unknown): boolean {
    // Default assets should always be available, so most errors are not recoverable
    // except for temporary file system issues
    return false
  }
}

/**
 * Create a CC default asset loader instance
 */
export function createCcDefaultAssetLoader(options?: {
  assetBasePath?: string
  manifest?: DefaultAssetManifest
  maxCacheSize?: number
  maxCacheEntries?: number
}): CcDefaultAssetLoader {
  return new CcDefaultAssetLoader(options)
}

/**
 * Global CC default asset loader instance
 */
let globalLoader: CcDefaultAssetLoader | null = null

export function getGlobalCcDefaultAssetLoader(): CcDefaultAssetLoader {
  if (!globalLoader) {
    globalLoader = new CcDefaultAssetLoader()
  }
  return globalLoader
}

export function resetGlobalCcDefaultAssetLoader(): void {
  globalLoader = null
}
