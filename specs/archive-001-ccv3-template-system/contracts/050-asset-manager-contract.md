# Asset Manager Contract

**Version**: 1.0.0
**Status**: Phase 1 - Design
**Last Updated**: 2025-11-06

## Overview

The Asset Manager contract defines interfaces for loading, caching, and serving character card assets from various URI schemes (embedded://, ccdefault:, HTTP/HTTPS, data:).

## Main Interface: AssetManager

```typescript
interface AssetManager {
  /**
   * Get asset by URI
   * @param uri - Asset URI
   * @returns Promise resolving to Asset or null
   */
  getAsset(uri: AssetURI): Promise<Asset | null>

  /**
   * Get asset as Buffer
   * @param uri - Asset URI
   * @returns Promise resolving to Buffer or null
   */
  getAssetBuffer(uri: AssetURI): Promise<Buffer | null>

  /**
   * Get asset as data URL
   * @param uri - Asset URI
   * @returns Promise resolving to data URL or null
   */
  getAssetDataURL(uri: AssetURI): Promise<string | null>

  /**
   * Check if asset exists
   * @param uri - Asset URI
   * @returns True if asset exists
   */
  hasAsset(uri: AssetURI): Promise<boolean>

  /**
   * Load multiple assets
   * @param uris - Array of URIs
   * @returns Promise resolving to map of URIs to assets
   */
  loadAssets(uris: AssetURI[]): Promise<Map<AssetURI, Asset | null>>

  /**
   * Preload assets
   * @param uris - Array of URIs to preload
   * @returns Promise resolving when complete
   */
  preloadAssets(uris: AssetURI[]): Promise<void>

  /**
   * Remove asset from cache
   * @param uri - Asset URI
   * @returns True if removed
   */
  removeFromCache(uri: AssetURI): boolean

  /**
   * Clear entire cache
   */
  clearCache(): void

  /**
   * Get cache statistics
   * @returns Cache statistics
   */
  getCacheStats(): CacheStats

  /**
   * Resolve asset URI
   * @param uri - Asset URI
   * @param context - Resolution context
   * @returns Promise resolving to resolved URI
   */
  resolveURI(uri: AssetURI, context: ResolutionContext): Promise<string>

  /**
   * Validate asset URI
   * @param uri - Asset URI to validate
   * @returns Validation result
   */
  validateURI(uri: string): URIValidationResult
}
```

## Asset Types

```typescript
interface Asset {
  uri: AssetURI
  buffer: Buffer
  metadata: AssetMetadata
  source: AssetSource
}

interface AssetMetadata {
  size: number
  mimeType: string
  extension: string
  width?: number
  height?: number
  lastModified?: number
  etag?: string
  encoding?: string
}

type AssetSource = 'embedded' | 'http' | 'https' | 'data' | 'ccdefault' | 'file' | 'memory'

type AssetURI = `embedded://${string}` | `ccdefault:` | `http://${string}` | `https://${string}` | `data:${string}`
```

## Cache Types

```typescript
interface CacheStats {
  totalAssets: number
  totalSize: number
  hitCount: number
  missCount: number
  hitRate: number
  oldestEntry?: Date
  newestEntry?: Date
  lruInfo?: LRUInfo
}

interface LRUInfo {
  head?: AssetURI
  tail?: AssetURI
  size: number
  maxSize: number
}

interface CacheEntry {
  asset: Asset
  accessCount: number
  lastAccessed: number
  expiresAt?: number
}
```

## URI Resolution

```typescript
interface ResolutionContext {
  baseURI?: AssetURI
  characterCard?: CharacterCardV3
  charxFile?: CHARXFile
  httpHeaders?: Record<string, string>
  timeout?: number
  followRedirects?: boolean
}

interface URIValidationResult {
  valid: boolean
  scheme: string | null
  errors?: URIValidationError[]
  warnings?: URIValidationWarning[]
}

interface URIValidationError {
  code: URIValidationErrorCode
  message: string
}

type URIValidationErrorCode =
  | 'INVALID_URI'
  | 'UNSUPPORTED_SCHEME'
  | 'INVALID_PATH'
  | 'MALFORMED_DATA_URL'

interface URIValidationWarning {
  code: URIValidationWarningCode
  message: string
}

type URIValidationWarningCode =
  | 'DEPRECATED_SCHEME'
  | 'INSECURE_PROTOCOL'
  | 'LARGE_DATA_URL'
```

## Asset Loaders

```typescript
interface AssetLoader {
  /**
   * Check if loader can handle URI scheme
   * @param uri - Asset URI
   * @returns True if can handle
   */
  canHandle(uri: AssetURI): boolean

  /**
   * Load asset from URI
   * @param uri - Asset URI
   * @param context - Load context
   * @returns Promise resolving to Asset
   */
  load(uri: AssetURI, context: LoadContext): Promise<Asset>

  /**
   * Check if asset exists
   * @param uri - Asset URI
   * @param context - Load context
   * @returns Promise resolving to boolean
   */
  exists(uri: AssetURI, context: LoadContext): Promise<boolean>

  /**
   * Get loader priority
   * @returns Priority number (lower = higher priority)
   */
  getPriority(): number
}

interface LoadContext {
  timeout?: number
  maxSize?: number
  httpHeaders?: Record<string, string>
  followRedirects?: boolean
  cache?: boolean
  characterCard?: CharacterCardV3
  charxFile?: CHARXFile
}
```

## Specific Loaders

### EmbeddedAssetLoader (for CHARX)

```typescript
interface EmbeddedAssetLoader extends AssetLoader {
  /**
   * Set CHARX file for asset resolution
   * @param file - CHARX file
   */
  setCHARXFile(file: CHARXFile): void

  /**
   * Get available assets
   * @returns Array of available asset URIs
   */
  getAvailableAssets(): string[]
}
```

### HTTPAssetLoader

```typescript
interface HTTPAssetLoader extends AssetLoader {
  /**
   * Set custom headers for HTTP requests
   * @param headers - HTTP headers
   */
  setHeaders(headers: Record<string, string>): void

  /**
   * Set authentication
   * @param auth - Authentication config
   */
  setAuth(auth: HTTPAuth): void

  /**
   * Get proxy configuration
   * @returns Proxy config or null
   */
  getProxy(): ProxyConfig | null
}

interface HTTPAuth {
  type: 'basic' | 'bearer' | 'api-key'
  username?: string
  password?: string
  token?: string
  key?: string
  value?: string
}

interface ProxyConfig {
  host: string
  port: number
  auth?: {
    username: string
    password: string
  }
}
```

### CCDefaultAssetLoader

```typescript
interface CCDefaultAssetLoader extends AssetLoader {
  /**
   * Get default asset for type
   * @param type - Asset type
   * @returns Default asset
   */
  getDefaultAsset(type: AssetType): Asset | null

  /**
   * Register custom default asset
   * @param type - Asset type
   * @param asset - Default asset
   */
  registerDefault(type: AssetType, asset: Asset): void

  /**
   * Check if default exists for type
   * @param type - Asset type
   * @returns True if default exists
   */
  hasDefault(type: AssetType): boolean
}
```

## Cache Strategies

```typescript
interface CacheStrategy {
  /**
   * Check if asset should be cached
   * @param asset - Asset to check
   * @returns True if should cache
   */
  shouldCache(asset: Asset): boolean

  /**
   * Get TTL for asset
   * @param asset - Asset
   * @returns TTL in milliseconds
   */
  getTTL(asset: Asset): number

  /**
   * Evict items when cache is full
   * @param cache - Current cache
   * @param toEvict - Number of items to evict
   * @returns Items to evict
   */
  evict(cache: Map<AssetURI, CacheEntry>, toEvict: number): AssetURI[]
}

interface LRUCacheStrategy extends CacheStrategy {
  /**
   * Access asset (update LRU info)
   * @param uri - Asset URI
   */
  access(uri: AssetURI): void

  /**
   * Get LRU order
   * @returns Array of URIs in LRU order
   */
  getLRUOrder(): AssetURI[]
}

interface TTLCacheStrategy extends CacheStrategy {
  /**
   * Check if asset is expired
   * @param entry - Cache entry
   * @returns True if expired
   */
  isExpired(entry: CacheEntry): boolean

  /**
   * Get expired entries
   * @param cache - Cache
   * @returns Expired URIs
   */
  getExpired(cache: Map<AssetURI, CacheEntry>): AssetURI[]
}
```

## Asset Transformations

```typescript
interface AssetTransformer {
  /**
   * Check if transformer can handle asset
   * @param asset - Asset
   * @returns True if can transform
   */
  canTransform(asset: Asset): boolean

  /**
   * Transform asset
   * @param asset - Asset
   * @param options - Transform options
   * @returns Transformed asset
   */
  transform(asset: Asset, options: TransformOptions): Promise<Asset>
}

interface TransformOptions {
  format?: string
  quality?: number
  width?: number
  height?: number
  resizeMode?: 'cover' | 'contain' | 'stretch'
  optimize?: boolean
}
```

## Configuration

```typescript
interface AssetManagerConfig {
  caching: {
    enabled: boolean
    strategy: 'lru' | 'ttl' | 'lfu' | 'custom'
    maxSize: number // bytes
    maxEntries: number
    defaultTTL: number // milliseconds
    cleanupInterval: number // milliseconds
  }
  loaders: {
    embedded: {
      enabled: boolean
      priority: number
    }
    http: {
      enabled: boolean
      priority: number
      timeout: number
      maxRedirects: number
      userAgent?: string
    }
    ccdefault: {
      enabled: boolean
      priority: number
    }
    data: {
      enabled: boolean
      priority: number
      maxSize: number
    }
  }
  network: {
    followRedirects: boolean
    maxRetries: number
    retryDelay: number
    enableCompression: boolean
  }
  performance: {
    preloadEnabled: boolean
    maxConcurrentLoads: number
    enableParallelLoading: boolean
    maxCacheMemory: number // percentage
  }
}
```

## Error Types

```typescript
class AssetLoadError extends CCV3Error {
  uri: AssetURI
  statusCode?: number
  statusText?: string
  cause?: Error
}

class AssetNotFoundError extends AssetLoadError {
  code: 'ASSET_NOT_FOUND'
  uri: AssetURI
}

class AssetAccessDeniedError extends AssetLoadError {
  code: 'ASSET_ACCESS_DENIED'
  uri: AssetURI
  reason: string
}

class AssetTooLargeError extends AssetLoadError {
  code: 'ASSET_TOO_LARGE'
  uri: AssetURI
  size: number
  maxSize: number
}

class AssetFormatError extends AssetLoadError {
  code: 'ASSET_FORMAT_ERROR'
  uri: AssetURI
  expectedFormat?: string
  actualFormat?: string
}

class CacheFullError extends CCV3Error {
  code: 'CACHE_FULL'
  maxSize: number
  currentSize: number
}
```

## Error Specifications

```typescript
// ASSET_NOT_FOUND
{
  code: 'ASSET_NOT_FOUND',
  message: 'Asset not found: embedded://assets/icon/images/main.png',
  uri: 'embedded://assets/icon/images/main.png'
}

// ASSET_ACCESS_DENIED
{
  code: 'ASSET_ACCESS_DENIED',
  message: 'Access denied to asset: http://example.com/image.png',
  uri: 'http://example.com/image.png',
  reason: '401 Unauthorized'
}

// ASSET_TOO_LARGE
{
  code: 'ASSET_TOO_LARGE',
  message: 'Asset exceeds maximum size: 10MB > 5MB',
  uri: 'data:image/png;base64,...',
  size: 10485760,
  maxSize: 5242880
}

// UNSUPPORTED_SCHEME
{
  code: 'UNSUPPORTED_SCHEME',
  message: 'Unsupported URI scheme: ftp://',
  scheme: 'ftp',
  supported: ['embedded', 'http', 'https', 'data', 'ccdefault']
}

// CACHE_FULL
{
  code: 'CACHE_FULL',
  message: 'Cache is full (100MB/100MB)',
  maxSize: 104857600,
  currentSize: 104857600
}
```

## Testing Requirements

Asset manager must pass:

1. **Asset loading**:
   - All URI schemes
   - Valid assets
   - Invalid assets
   - Malformed URIs

2. **Caching**:
   - Cache storage
   - Cache retrieval
   - Cache eviction
   - TTL handling

3. **Network**:
   - HTTP/HTTPS requests
   - Redirect handling
   - Timeout handling
   - Error responses

4. **CHARX integration**:
   - Embedded asset resolution
   - File extraction
   - URI mapping
   - Path handling

5. **Performance**:
   - Concurrent loading
   - Large files
   - Memory management
   - Cache efficiency

## Implementation Status

- [x] Contract defined
- [ ] Implementation
- [ ] Tests written
- [ ] Validated
