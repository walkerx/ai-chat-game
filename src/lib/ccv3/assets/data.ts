/**
 * Data URI Asset Loader
 *
 * Loads assets from data: URIs which contain inline base64-encoded data.
 * These URIs have the format: data:<mediatype>;base64,<data>
 */

import pino from 'pino'
import type {
  AssetURI,
  DataURI,
  BaseAsset,
  ImageAsset,
  AudioAsset,
  AssetLoadOptions,
  AssetLoadResult,
  AssetLoadError,
  AssetLoader,
  DataUriMetadata,
  ASSET_EXTENSIONS
} from './types'
import {
  AssetType,
  ImageFormat,
  AudioFormat,
  isDataURI,
  getFileExtension,
  getAssetTypeFromExtension,
  MAX_DATA_URI_SIZE
} from './types'

// Configure logger
const logger = pino({
  name: 'ccv3-asset-loader-data',
  level: process.env.LOG_LEVEL || 'info'
})

/**
 * Parsed data URI components
 */
interface ParsedDataUri {
  mimeType: string
  encoding: 'base64' | 'ascii' | 'utf8'
  data: string
  originalUri: string
}

/**
 * Data URI Asset Loader Implementation
 */
export class DataUriAssetLoader implements AssetLoader {
  private maxDataUriSize: number

  constructor(options?: {
    maxDataUriSize?: number
  }) {
    this.maxDataUriSize = options?.maxDataUriSize || MAX_DATA_URI_SIZE

    logger.debug({
      maxDataUriSize: this.maxDataUriSize
    }, 'Initialized data URI asset loader')
  }

  /**
   * Check if this loader can handle the URI
   */
  canLoad(uri: AssetURI): boolean {
    return isDataURI(uri)
  }

  /**
   * Load an asset from a data URI
   */
  async load(uri: AssetURI, options?: AssetLoadOptions): Promise<AssetLoadResult> {
    if (!isDataURI(uri)) {
      return this.createErrorResult(uri, 'INVALID_SCHEME', 'URI is not a data: scheme')
    }

    const startTime = Date.now()
    const opts = {
      validate: true,
      extractMetadata: true,
      ...options
    }

    logger.debug({ uri }, 'Loading data URI asset')

    try {
      // Parse the data URI
      const parsed = this.parseDataUri(uri)
      if (!parsed) {
        return this.createErrorResult(uri, 'INVALID_URI', 'Invalid data URI format')
      }

      // Check size limit
      if (uri.length > this.maxDataUriSize) {
        return this.createErrorResult(
          uri,
          'SIZE_EXCEEDED',
          `Data URI exceeds size limit: ${uri.length} bytes (max: ${this.maxDataUriSize})`
        )
      }

      // Decode the data
      const decodedData = this.decodeData(parsed)

      // Create the asset
      const fileExt = this.getExtensionFromMimeType(parsed.mimeType) || getFileExtension(uri)
      const assetType = this.getAssetTypeFromMimeType(parsed.mimeType) || getAssetTypeFromExtension(fileExt)

      const asset = await this.createAsset(uri, decodedData, assetType, fileExt, parsed, {
        extractMetadata: opts.extractMetadata
      })

      const loadTime = Date.now() - startTime

      logger.debug({
        uri,
        size: asset.size,
        type: asset.type,
        mimeType: parsed.mimeType,
        loadTime
      }, 'Successfully loaded data URI asset')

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
      }, 'Failed to load data URI asset')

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
   * Preload multiple data URI assets
   */
  async preload(uris: AssetURI[], options?: AssetLoadOptions): Promise<AssetLoadResult[]> {
    const validUris = uris.filter(uri => isDataURI(uri))

    if (validUris.length === 0) {
      return []
    }

    logger.debug({ count: validUris.length }, 'Preloading data URI assets')

    const results: AssetLoadResult[] = []

    // Process each URI
    for (const uri of validUris) {
      const result = await this.load(uri, options)
      results.push(result)
    }

    logger.debug({
      total: uris.length,
      success: results.filter(r => r.success).length,
      failed: results.filter(r => !r.success).length
    }, 'Preloading complete')

    return results
  }

  /**
   * Validate if a data URI is valid
   */
  async validate(uri: AssetURI): Promise<boolean> {
    if (!isDataURI(uri)) {
      return false
    }

    try {
      const parsed = this.parseDataUri(uri)
      if (!parsed) {
        return false
      }

      // Try to decode the data
      this.decodeData(parsed)

      return true
    } catch (error) {
      logger.debug({ uri, error }, 'Data URI validation failed')
      return false
    }
  }

  /**
   * Get data URI statistics
   */
  getStats() {
    return {
      maxDataUriSize: this.maxDataUriSize,
      totalProcessed: 0 // TODO: Track total processed
    }
  }

  // =========================================================================

  /**
   * Parse a data URI into components
   */
  private parseDataUri(uri: DataURI): ParsedDataUri | null {
    // Format: data:<mediatype>;base64,<data>
    // or: data:<mediatype>,<data>

    const match = uri.match(/^data:([^;,]+)(;([^,]+))?,(.+)$/)
    if (!match) {
      return null
    }

    const [, mimeType, , encoding, data] = match

    // Determine encoding
    let enc: 'base64' | 'ascii' | 'utf8' = 'ascii'
    if (encoding) {
      if (encoding === 'base64') {
        enc = 'base64'
      } else {
        // Other encodings (e.g., 'charset=utf-8')
        enc = 'utf8'
      }
    }

    return {
      mimeType: mimeType.toLowerCase(),
      encoding: enc,
      data: data,
      originalUri: uri
    }
  }

  /**
   * Decode data based on encoding
   */
  private decodeData(parsed: ParsedDataUri): Buffer {
    try {
      if (parsed.encoding === 'base64') {
        // Validate base64 string
        const base64Regex = /^[A-Za-z0-9+/]*={0,2}$/
        if (!base64Regex.test(parsed.data)) {
          throw new Error('Invalid base64 data')
        }

        return Buffer.from(parsed.data, 'base64')
      } else {
        // Decode URL-encoded or plain text
        const decoded = decodeURIComponent(parsed.data)
        return Buffer.from(decoded, 'utf8')
      }
    } catch (error) {
      throw new Error(`Failed to decode data: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  /**
   * Get file extension from MIME type
   */
  private getExtensionFromMimeType(mimeType: string): string | null {
    const type = mimeType.toLowerCase()

    if (type.startsWith('image/')) {
      switch (type) {
        case 'image/png': return 'png'
        case 'image/jpeg': return 'jpg'
        case 'image/jpg': return 'jpg'
        case 'image/gif': return 'gif'
        case 'image/webp': return 'webp'
        case 'image/svg+xml': return 'svg'
        case 'image/bmp': return 'bmp'
        case 'image/x-icon':
        case 'image/vnd.microsoft.icon': return 'ico'
      }
    } else if (type.startsWith('audio/')) {
      switch (type) {
        case 'audio/mpeg': return 'mp3'
        case 'audio/wav':
        case 'audio/x-wav': return 'wav'
        case 'audio/ogg': return 'ogg'
        case 'audio/aac': return 'aac'
        case 'audio/flac': return 'flac'
        case 'audio/mp4': return 'm4a'
      }
    } else if (type.startsWith('text/')) {
      if (type === 'text/plain') return 'txt'
      if (type === 'text/markdown') return 'md'
      if (type === 'text/json' || type === 'application/json') return 'json'
    } else if (type === 'application/json') {
      return 'json'
    }

    return null
  }

  /**
   * Get asset type from MIME type
   */
  private getAssetTypeFromMimeType(mimeType: string): AssetType {
    const type = mimeType.toLowerCase()

    if (type.startsWith('image/')) return AssetType.IMAGE
    if (type.startsWith('audio/')) return AssetType.AUDIO
    if (type.startsWith('video/')) return AssetType.VIDEO
    if (type === 'application/json' || type === 'text/json') return AssetType.JSON
    if (type.startsWith('text/')) return AssetType.TEXT

    return AssetType.UNKNOWN
  }

  /**
   * Create an asset from decoded data
   */
  private async createAsset(
    uri: AssetURI,
    data: Buffer,
    assetType: AssetType,
    fileExt: string,
    parsed: ParsedDataUri,
    options: { extractMetadata: boolean }
  ): Promise<BaseAsset> {
    const baseAsset: BaseAsset = {
      uri,
      type: assetType,
      size: data.length,
      lastModified: Date.now()
    }

    // Create data URI metadata
    const dataUriMetadata: DataUriMetadata = {
      source: 'data:',
      loadedAt: Date.now(),
      loadTime: 0,
      cacheHit: false,
      mimeType: parsed.mimeType,
      encoding: parsed.encoding,
      dataSize: parsed.data.length,
      decodedSize: data.length
    }

    // Extract metadata based on asset type
    if (options.extractMetadata) {
      if (assetType === AssetType.IMAGE) {
        const metadata = await this.extractImageMetadata(data, fileExt, parsed, dataUriMetadata)
        return { ...baseAsset, metadata } as ImageAsset
      } else if (assetType === AssetType.AUDIO) {
        const metadata = await this.extractAudioMetadata(data, fileExt, parsed, dataUriMetadata)
        return { ...baseAsset, metadata } as AudioAsset
      }
    }

    return { ...baseAsset, metadata: dataUriMetadata }
  }

  /**
   * Extract image metadata
   */
  private async extractImageMetadata(
    data: Buffer,
    fileExt: string,
    parsed: ParsedDataUri,
    baseMetadata: DataUriMetadata
  ): Promise<any> {
    // TODO: Use image metadata extraction library
    // For now, return basic metadata

    const format = this.getImageFormat(fileExt)
    const hasAlpha = format === ImageFormat.PNG || format === ImageFormat.GIF

    return {
      ...baseMetadata,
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
  private async extractAudioMetadata(
    data: Buffer,
    fileExt: string,
    parsed: ParsedDataUri,
    baseMetadata: DataUriMetadata
  ): Promise<any> {
    // TODO: Use audio metadata extraction library
    // For now, return basic metadata

    const format = this.getAudioFormat(fileExt)

    return {
      ...baseMetadata,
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
   * Get error code from error
   */
  private getErrorCode(error: unknown): string {
    if (error instanceof Error) {
      const message = error.message.toLowerCase()
      if (message.includes('invalid')) return 'INVALID_URI'
      if (message.includes('decode')) return 'DECODE_ERROR'
      if (message.includes('size')) return 'SIZE_EXCEEDED'
      if (message.includes('base64')) return 'INVALID_BASE64'
      return 'PARSE_ERROR'
    }
    return 'UNKNOWN_ERROR'
  }

  /**
   * Check if error is recoverable
   */
  private isRecoverableError(error: unknown): boolean {
    // Data URI errors are generally not recoverable since the data is inline
    return false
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
        recoverable: this.isRecoverableError(cause)
      },
      loadTime: 0,
      cacheHit: false
    }
  }
}

/**
 * Create a data URI asset loader instance
 */
export function createDataUriAssetLoader(options?: {
  maxDataUriSize?: number
}): DataUriAssetLoader {
  return new DataUriAssetLoader(options)
}

/**
 * Global data URI asset loader instance
 */
let globalLoader: DataUriAssetLoader | null = null

export function getGlobalDataUriAssetLoader(): DataUriAssetLoader {
  if (!globalLoader) {
    globalLoader = new DataUriAssetLoader()
  }
  return globalLoader
}

export function resetGlobalDataUriAssetLoader(): void {
  globalLoader = null
}
