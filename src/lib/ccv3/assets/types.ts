/**
 * CCV3 Asset Management System - Type Definitions
 *
 * This module defines all types for the asset management system including:
 * - AssetURI types for all supported URI schemes
 * - Asset metadata and validation types
 * - Cache configuration and management types
 * - Asset loading and preloading types
 * - Performance monitoring types
 */

import type { Readable } from 'stream'

// ============================================================================
// URI Scheme Types
// ============================================================================

/**
 * AssetURI - Union type for all supported asset URI schemes
 */
export type AssetURI =
  | EmbeddedURI
  | CcDefaultURI
  | HttpURI
  | HttpsURI
  | DataURI

/**
 * Embedded URI - References assets embedded in CHARX files
 * Format: embedded://path/to/asset.ext
 */
export type EmbeddedURI = `embedded://${string}`

/**
 * CC Default URI - References built-in default assets
 * Format: ccdefault:default_asset_name.ext
 */
export type CcDefaultURI = `ccdefault:${string}`

/**
 * HTTP URI - References assets via HTTP
 * Format: http://example.com/path/asset.ext
 */
export type HttpURI = `http://${string}`

/**
 * HTTPS URI - References assets via secure HTTP
 * Format: https://example.com/path/asset.ext
 */
export type HttpsURI = `https://${string}`

/**
 * Data URI - Inline base64-encoded data
 * Format: data:<mediatype>;base64,<data>
 */
export type DataURI = `data:${string}`

/**
 * URI Scheme types
 */
export enum UriScheme {
  EMBEDDED = 'embedded',
  CCDEFAULT = 'ccdefault',
  HTTP = 'http',
  HTTPS = 'https',
  DATA = 'data'
}

/**
 * Check if a URI is a valid AssetURI
 */
export function isAssetURI(uri: string): uri is AssetURI {
  return isEmbeddedURI(uri) ||
    isCcDefaultURI(uri) ||
    isHttpURI(uri) ||
    isHttpsURI(uri) ||
    isDataURI(uri)
}

/**
 * Check if URI is embedded:// scheme
 */
export function isEmbeddedURI(uri: string): uri is EmbeddedURI {
  return uri.startsWith('embedded://')
}

/**
 * Check if URI is ccdefault:// scheme
 */
export function isCcDefaultURI(uri: string): uri is CcDefaultURI {
  return uri.startsWith('ccdefault:')
}

/**
 * Check if URI is http:// scheme
 */
export function isHttpURI(uri: string): uri is HttpURI {
  return uri.startsWith('http://')
}

/**
 * Check if URI is https:// scheme
 */
export function isHttpsURI(uri: string): uri is HttpsURI {
  return uri.startsWith('https://')
}

/**
 * Check if URI is data: scheme
 */
export function isDataURI(uri: string): uri is DataURI {
  return uri.startsWith('data:')
}

/**
 * Get the scheme from a URI
 */
export function getUriScheme(uri: AssetURI): UriScheme {
  if (isEmbeddedURI(uri)) return UriScheme.EMBEDDED
  if (isCcDefaultURI(uri)) return UriScheme.CCDEFAULT
  if (isHttpURI(uri)) return UriScheme.HTTP
  if (isHttpsURI(uri)) return UriScheme.HTTPS
  if (isDataURI(uri)) return UriScheme.DATA
  throw new Error(`Unknown URI scheme: ${uri}`)
}

// ============================================================================
// Asset Types
// ============================================================================

/**
 * Supported asset types
 */
export enum AssetType {
  IMAGE = 'image',
  AUDIO = 'audio',
  VIDEO = 'video',
  JSON = 'json',
  TEXT = 'text',
  UNKNOWN = 'unknown'
}

/**
 * Supported image formats
 */
export enum ImageFormat {
  PNG = 'png',
  JPG = 'jpg',
  JPEG = 'jpeg',
  GIF = 'gif',
  WEBP = 'webp',
  SVG = 'svg',
  BMP = 'bmp',
  ICO = 'ico'
}

/**
 * Supported audio formats
 */
export enum AudioFormat {
  MP3 = 'mp3',
  WAV = 'wav',
  OGG = 'ogg',
  AAC = 'aac',
  FLAC = 'flac',
  M4A = 'm4a'
}

/**
 * Character asset types as defined in CCV3 spec
 */
export enum CharacterAssetType {
  ICON = 'icon',
  BACKGROUND = 'background',
  USER_ICON = 'user_icon',
  EMOTION = 'emotion',
  VOICE = 'voice',
  MUSIC = 'music',
  EFFECT = 'effect',
  SPRITE = 'sprite',
  ANIMATION = 'animation'
}

/**
 * Base asset interface
 */
export interface BaseAsset {
  uri: AssetURI
  type: AssetType
  size: number
  lastModified?: number
  checksum?: string
  metadata?: AssetMetadata
}

/**
 * Image asset with metadata
 */
export interface ImageAsset extends BaseAsset {
  type: AssetType.IMAGE
  format: ImageFormat
  width: number
  height: number
  hasAlpha: boolean
  metadata: ImageMetadata
}

/**
 * Audio asset with metadata
 */
export interface AudioAsset extends BaseAsset {
  type: AssetType.AUDIO
  format: AudioFormat
  duration: number
  bitrate?: number
  sampleRate?: number
  channels?: number
  metadata: AudioMetadata
}

/**
 * Character asset from CCV3 character card
 */
export interface CharacterAsset {
  type: CharacterAssetType
  uri: AssetURI
  name: string
  ext: string
  metadata?: CharacterAssetMetadata
}

/**
 * Character asset metadata
 */
export interface CharacterAssetMetadata {
  displayName?: string
  tags?: string[]
  order?: number
  activationType?: 'always' | 'conditional' | 'emotion'
  emotions?: string[]
  condition?: string
}

// ============================================================================
// Asset Metadata
// ============================================================================

/**
 * Base metadata interface
 */
export interface BaseMetadata {
  source: AssetURI
  loadedAt: number
  loadTime: number
  cacheHit: boolean
  mimeType?: string
}

/**
 * Union type for all asset metadata
 */
export type AssetMetadata = BaseMetadata | ImageMetadata | AudioMetadata

/**
 * Image metadata
 */
export interface ImageMetadata extends BaseMetadata {
  format: ImageFormat
  width: number
  height: number
  colorSpace: string
  hasAlpha: boolean
  dpi?: number
  exif?: Record<string, unknown>
}

/**
 * Audio metadata
 */
export interface AudioMetadata extends BaseMetadata {
  format: AudioFormat
  duration: number
  bitrate: number
  sampleRate: number
  channels: number
  tags?: Record<string, string>
}

/**
 * Data URI metadata
 */
export interface DataUriMetadata extends BaseMetadata {
  mimeType: string
  encoding: 'base64' | 'ascii' | 'utf8'
  dataSize: number
  decodedSize: number
}

/**
 * Generic metadata for unknown asset types
 */
export interface GenericMetadata extends BaseMetadata {
  contentType?: string
  description?: string
  tags?: string[]
}

// ============================================================================
// Asset Loading
// ============================================================================

/**
 * Asset loading options
 */
export interface AssetLoadOptions {
  validate?: boolean
  extractMetadata?: boolean
  timeout?: number
  cache?: boolean
  priority?: 'low' | 'normal' | 'high'
  headers?: Record<string, string>
}

/**
 * Asset loading result
 */
export interface AssetLoadResult<T extends BaseAsset = BaseAsset> {
  success: boolean
  asset?: T
  error?: AssetLoadError
  loadTime: number
  cacheHit: boolean
}

/**
 * Asset loading error
 */
export interface AssetLoadError {
  code: string
  message: string
  uri: AssetURI
  cause?: Error
  recoverable: boolean
}

/**
 * Asset loader interface
 */
export interface AssetLoader {
  canLoad(uri: AssetURI): boolean
  load(uri: AssetURI, options?: AssetLoadOptions): Promise<AssetLoadResult>
  preload(uris: AssetURI[], options?: AssetLoadOptions): Promise<AssetLoadResult[]>
  validate(uri: AssetURI): Promise<boolean>
}

// ============================================================================
// Cache Management
// ============================================================================

/**
 * Cache entry
 */
export interface CacheEntry {
  asset: BaseAsset
  accessCount: number
  lastAccessed: number
  expiresAt?: number
  size: number
}

/**
 * Cache statistics
 */
export interface CacheStats {
  entryCount: number
  hitCount: number
  missCount: number
  hitRate: number
  totalSize: number
  maxSize: number
  oldestEntry?: number
  newestEntry?: number
}

/**
 * Cache configuration
 */
export interface CacheConfig {
  maxEntries?: number
  maxSize?: number // in bytes
  ttl?: number // time to live in ms
  lru?: boolean // enable LRU eviction
  compression?: boolean
  persistent?: boolean // persist cache to disk
}

/**
 * LRU Cache entry with metadata
 */
export interface LRUCacheEntry<T> extends CacheEntry {
  key: string
  value: T
  previous?: LRUCacheEntry<T>
  next?: LRUCacheEntry<T>
}

/**
 * TTL Cache entry with expiration
 */
export interface TTLCacheEntry<T> extends CacheEntry {
  key: string
  value: T
  createdAt: number
  expiresAt: number
}

// ============================================================================
// Asset Validation
// ============================================================================

/**
 * Validation result
 */
export interface ValidationResult {
  valid: boolean
  errors: ValidationError[]
  warnings: ValidationWarning[]
  metadata?: Record<string, unknown>
}

/**
 * Validation error
 */
export interface ValidationError {
  code: string
  message: string
  field?: string
  value?: unknown
}

/**
 * Validation warning
 */
export interface ValidationWarning {
  code: string
  message: string
  field?: string
  suggestion?: string
}

/**
 * Asset validator interface
 */
export interface AssetValidator {
  validate(asset: BaseAsset): Promise<ValidationResult>
  validateUri(uri: AssetURI): Promise<ValidationResult>
  validateSize(size: number): boolean
  validateFormat(format: string): boolean
}

// ============================================================================
// Asset Manager
// ============================================================================

/**
 * Asset manager configuration
 */
export interface AssetManagerConfig {
  cache?: CacheConfig
  loadTimeout?: number
  maxConcurrentLoads?: number
  retryAttempts?: number
  retryDelay?: number
  enableValidation?: boolean
  enablePreloading?: boolean
  enableMetrics?: boolean
  allowedDomains?: string[]
  blockedDomains?: string[]
  maxDataUriSize?: number
  defaultHeaders?: Record<string, string>
}

/**
 * Asset preloading strategy
 */
export interface PreloadStrategy {
  priority: AssetURI[]
  batchSize: number
  parallel: boolean
  onProgress?: (loaded: number, total: number) => void
}

/**
 * Asset manager statistics
 */
export interface AssetManagerStats {
  totalLoaded: number
  totalCached: number
  totalFailed: number
  totalPreloaded: number
  cacheStats: CacheStats
  loadTimes: {
    average: number
    min: number
    max: number
    median: number
  }
  activeLoads: number
  queueSize: number
}

/**
 * Asset manager interface
 */
export interface AssetManager {
  // Asset loading
  getAsset<T extends BaseAsset = BaseAsset>(uri: AssetURI, options?: AssetLoadOptions): Promise<T | null>
  getAssetSync<T extends BaseAsset = BaseAsset>(uri: AssetURI): T | null
  loadAsset<T extends BaseAsset = BaseAsset>(uri: AssetURI, options?: AssetLoadOptions): Promise<AssetLoadResult<T>>

  // Preloading
  preloadAssets(uris: AssetURI[], options?: AssetLoadOptions): Promise<AssetLoadResult[]>
  preloadAssetsWithStrategy(uris: AssetURI[], strategy: PreloadStrategy): Promise<AssetLoadResult[]>

  // Cache management
  clearCache(): void
  getCacheStats(): CacheStats
  isCached(uri: AssetURI): boolean
  cacheAsset(uri: AssetURI, asset: BaseAsset): void
  removeFromCache(uri: AssetURI): void

  // Validation
  validateAsset(uri: AssetURI): Promise<ValidationResult>
  validateAssetSync(uri: AssetURI): ValidationResult

  // Asset management
  getAvailableAssets(): AssetURI[]
  getAssetMetadata(uri: AssetURI): BaseMetadata | null
  getAssetType(uri: AssetURI): AssetType | null
  isAssetLoaded(uri: AssetURI): boolean

  // Statistics and monitoring
  getStats(): AssetManagerStats
  resetStats(): void

  // Configuration
  updateConfig(config: Partial<AssetManagerConfig>): void
  getConfig(): AssetManagerConfig

  // Lifecycle
  initialize(): Promise<void>
  shutdown(): Promise<void>
}

// ============================================================================
// Asset Registry
// ============================================================================

/**
 * Asset registry entry
 */
export interface AssetRegistryEntry {
  uri: AssetURI
  characterId?: string
  asset: BaseAsset
  registeredAt: number
  lastUsed: number
  useCount: number
  tags?: string[]
}

/**
 * Asset registry for managing character assets
 */
export interface AssetRegistry {
  registerAsset(uri: AssetURI, asset: BaseAsset, characterId?: string): void
  unregisterAsset(uri: AssetURI): void
  getAsset(uri: AssetURI): BaseAsset | null
  listAssets(characterId?: string): AssetURI[]
  findAssets(filter: AssetFilter): AssetURI[]
  getRegistryStats(): RegistryStats
  clearRegistry(): void
}

/**
 * Asset filter for searching
 */
export interface AssetFilter {
  type?: AssetType | AssetType[]
  characterId?: string
  tags?: string[]
  minSize?: number
  maxSize?: number
  createdAfter?: number
  createdBefore?: number
}

/**
 * Registry statistics
 */
export interface RegistryStats {
  totalAssets: number
  totalCharacters: number
  totalSize: number
  averageAssetSize: number
  mostUsedAsset: AssetURI | null
  newestAsset: AssetURI | null
  oldestAsset: AssetURI | null
}

// ============================================================================
// Performance Monitoring
// ============================================================================

/**
 * Performance metrics for asset operations
 */
export interface AssetMetrics {
  loadTime: number
  cacheHit: boolean
  fileSize: number
  networkTime?: number
  decodeTime?: number
  validationTime?: number
  timestamp: number
}

/**
 * Performance aggregator
 */
export interface MetricsAggregator {
  recordMetric(metric: AssetMetrics): void
  getAverageLoadTime(): number
  getCacheHitRate(): number
  getTotalTransferred(): number
  getMetricsHistory(): AssetMetrics[]
  reset(): void
}

// ============================================================================
// Asset Streaming
// ============================================================================

/**
 * Asset stream for large assets
 */
export interface AssetStream {
  uri: AssetURI
  stream: Readable
  totalSize: number
  contentType: string
  metadata?: BaseMetadata
}

/**
 * Streaming options
 */
export interface StreamOptions {
  start?: number
  end?: number
  timeout?: number
}

// ============================================================================
// Constants
// ============================================================================

/**
 * Maximum data URI size (1MB)
 */
export const MAX_DATA_URI_SIZE = 1024 * 1024

/**
 * Default cache size limits
 */
export const DEFAULT_CACHE_CONFIG: CacheConfig = {
  maxEntries: 1000,
  maxSize: 50 * 1024 * 1024, // 50MB
  ttl: 60 * 60 * 1000, // 1 hour
  lru: true,
  compression: false,
  persistent: false
}

/**
 * Default asset manager configuration
 */
export const DEFAULT_ASSET_MANAGER_CONFIG: AssetManagerConfig = {
  cache: DEFAULT_CACHE_CONFIG,
  loadTimeout: 10000, // 10 seconds
  maxConcurrentLoads: 5,
  retryAttempts: 3,
  retryDelay: 1000, // 1 second
  enableValidation: true,
  enablePreloading: true,
  enableMetrics: true,
  maxDataUriSize: MAX_DATA_URI_SIZE
}

/**
 * Supported file extensions by asset type
 */
export const ASSET_EXTENSIONS: Record<AssetType, string[]> = {
  [AssetType.IMAGE]: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'ico'],
  [AssetType.AUDIO]: ['mp3', 'wav', 'ogg', 'aac', 'flac', 'm4a'],
  [AssetType.VIDEO]: ['mp4', 'avi', 'mov', 'webm', 'mkv'],
  [AssetType.JSON]: ['json'],
  [AssetType.TEXT]: ['txt', 'md', 'log'],
  [AssetType.UNKNOWN]: []
}

// ============================================================================
// Utility Types
// ============================================================================

/**
 * Type guard for ImageAsset
 */
export function isImageAsset(asset: BaseAsset): asset is ImageAsset {
  return asset.type === AssetType.IMAGE
}

/**
 * Type guard for AudioAsset
 */
export function isAudioAsset(asset: BaseAsset): asset is AudioAsset {
  return asset.type === AssetType.AUDIO
}

/**
 * Extract file extension from URI
 */
export function getFileExtension(uri: AssetURI): string {
  const path = uri.split('://')[1] || uri
  const parts = path.split('/')
  const fileName = parts[parts.length - 1]
  const ext = fileName.split('.').pop()
  return ext || ''
}

/**
 * Get asset type from file extension
 */
export function getAssetTypeFromExtension(ext: string): AssetType {
  const lowerExt = ext.toLowerCase()
  if (ASSET_EXTENSIONS[AssetType.IMAGE].includes(lowerExt)) return AssetType.IMAGE
  if (ASSET_EXTENSIONS[AssetType.AUDIO].includes(lowerExt)) return AssetType.AUDIO
  if (ASSET_EXTENSIONS[AssetType.VIDEO].includes(lowerExt)) return AssetType.VIDEO
  if (ASSET_EXTENSIONS[AssetType.JSON].includes(lowerExt)) return AssetType.JSON
  if (ASSET_EXTENSIONS[AssetType.TEXT].includes(lowerExt)) return AssetType.TEXT
  return AssetType.UNKNOWN
}
