# CCV3 System Contract

**Version**: 1.0.0
**Status**: Phase 1 - Design
**Last Updated**: 2025-11-06

## Overview

The CCV3 System contract defines the main public API that orchestrates all modules (parsers, validators, template engine, lorebook engine, asset manager) into a cohesive system.

## Main Interface: CCV3System

```typescript
interface CCV3System {
  /**
   * Load character card from various sources
   * @param source - File path, Buffer, or CharacterCardV3
   * @param options - Loading options
   * @returns Promise resolving to CharacterCardInstance
   */
  loadCharacterCard(
    source: CharacterCardSource,
    options?: LoadOptions
  ): Promise<CharacterCardInstance>

  /**
   * Load character card from file
   * @param filePath - Path to character card file
   * @param options - Loading options
   * @returns Promise resolving to CharacterCardInstance
   */
  loadCharacterCardFromFile(
    filePath: string,
    options?: LoadOptions
  ): Promise<CharacterCardInstance>

  /**
   * Load character card from buffer
   * @param buffer - File buffer
   * @param format - File format
   * @param options - Loading options
   * @returns Promise resolving to CharacterCardInstance
   */
  loadCharacterCardFromBuffer(
    buffer: Buffer,
    format: FileFormat,
    options?: LoadOptions
  ): Promise<CharacterCardInstance>

  /**
   * Load character card from JSON
   * @param json - JSON string or object
   * @param options - Loading options
   * @returns Promise resolving to CharacterCardInstance
   */
  loadCharacterCardFromJSON(
    json: string | object,
    options?: LoadOptions
  ): Promise<CharacterCardInstance>

  /**
   * Render prompt for character card
   * @param instance - Character card instance
   * @param template - Template string or ID
   * @param chatContext - Chat messages
   * @param options - Render options
   * @returns Promise resolving to RenderResult
   */
  renderPrompt(
    instance: CharacterCardInstance,
    template: string | TemplateID,
    chatContext: ChatMessage[],
    options?: RenderOptions
  ): Promise<RenderResult>

  /**
   * Get character card metadata
   * @param instance - Character card instance
   * @returns Metadata
   */
  getMetadata(instance: CharacterCardInstance): CharacterCardMetadata

  /**
   * Update lorebook for character
   * @param instance - Character card instance
   * @param context - Chat context
   * @returns Promise resolving to updated lorebook entries
   */
  updateLorebook(
    instance: CharacterCardInstance,
    context: MatchingContext
  ): Promise<LorebookUpdateResult>

  /**
   * Get available assets
   * @param instance - Character card instance
   * @returns Array of asset URIs
   */
  getAvailableAssets(instance: CharacterCardInstance): AssetURI[]

  /**
   * Get asset from character card
   * @param instance - Character card instance
   * @param uri - Asset URI
   * @returns Promise resolving to Asset or null
   */
  getAsset(
    instance: CharacterCardInstance,
    uri: AssetURI
  ): Promise<Asset | null>

  /**
   * Validate character card
   * @param card - Character card to validate
   * @returns Promise resolving to ValidationResult
   */
  validateCharacterCard(
    card: unknown
  ): Promise<ValidationResult<CharacterCardV3>>

  /**
   * Get system configuration
   * @returns System configuration
   */
  getConfig(): SystemConfig

  /**
   * Update system configuration
   * @param config - New configuration
   */
  updateConfig(config: Partial<SystemConfig>): void

  /**
   * Create character card from scratch
   * @param data - Character card data
   * @param format - Output format
   * @param options - Export options
   * @returns Promise resolving to exported data
   */
  createCharacterCard(
    data: CharacterCardV3 | Partial<CharacterCardV3>,
    format: ExportFormat,
    options?: ExportOptions
  ): Promise<ExportResult>

  /**
   * Get statistics
   * @returns System statistics
   */
  getStats(): SystemStats

  /**
   * Reset system state
   */
  reset(): void

  /**
   * Shutdown system
   * @returns Promise resolving when shutdown complete
   */
  shutdown(): Promise<void>
}
```

## Instance Types

```typescript
interface CharacterCardInstance {
  id: string
  card: CharacterCardV3
  metadata: CharacterCardMetadata
  state: CharacterCardState
  lorebook: {
    entries: LorebookEntry[]
    globalEntries: LorebookEntry[]
    lastUpdate?: number
    cache: Map<string, MatchingResult>
  }
  assets: AssetManager
  context: {
    turn: number
    lastActive: number
    usageCount: number
  }
}

interface CharacterCardMetadata {
  filePath?: string
  fileFormat: FileFormat
  fileSize?: number
  loadTime: number
  validationTime: number
  schemaVersion: string
  dependencies: string[]
  hash: string
}

interface CharacterCardState {
  initialized: boolean
  lorebookLoaded: boolean
  assetsLoaded: boolean
  templateCompiled?: string
  lastRender?: number
  errorCount: number
  warningCount: number
}
```

## Source and Options Types

```typescript
type CharacterCardSource = string | Buffer | CharacterCardV3 | object

type FileFormat = 'json' | 'charx' | 'png' | 'auto'

type TemplateID = string

type ExportFormat = 'json' | 'charx' | 'png'

interface LoadOptions {
  validate?: boolean
  strict?: boolean
  preloadAssets?: boolean
  loadLorebook?: boolean
  cache?: boolean
  timeout?: number
}

interface RenderOptions {
  locale?: string
  maxTokens?: number
  temperature?: number
  includeLorebook?: boolean
  lorebookBudget?: number
  templateVariables?: Record<string, unknown>
  debug?: boolean
  timeout?: number
}

interface ExportOptions {
  includeAssets?: boolean
  compress?: boolean
  embedAssets?: boolean
  validate?: boolean
}
```

## Result Types

```typescript
interface RenderResult {
  success: boolean
  prompt?: string
  errors?: RenderError[]
  warnings?: RenderWarning[]
  metadata: RenderMetadata
}

interface RenderMetadata {
  tokenCount: number
  lorebookEntriesUsed: number
  renderTime: number
  templateSize: number
  contextSize: number
  assetsLoaded: number
}

interface LorebookUpdateResult {
  entries: LorebookEntry[]
  totalTokens: number
  withinBudget: boolean
  matchedEntries: number
  scanDepth: number
  updateTime: number
}

interface ExportResult {
  success: boolean
  data?: Buffer | string
  format: ExportFormat
  size?: number
  warnings?: ExportWarning[]
}

interface ExportWarning {
  code: string
  message: string
  field?: string
}

interface SystemStats {
  loadedCards: number
  activeInstances: number
  totalRenders: number
  cacheHitRate: number
  averageRenderTime: number
  memoryUsage: {
    total: number
    cached: number
    assets: number
  }
  uptime: number
}
```

## System Configuration

```typescript
interface SystemConfig {
  validation: {
    strict: boolean
    allowUnknownFields: boolean
    coerceTypes: boolean
    validateOnLoad: boolean
  }
  template: {
    defaultTemplate?: string
    maxTokens: number
    strictRendering: boolean
    enableDebugOutput: boolean
    cacheCompiledTemplates: boolean
  }
  lorebook: {
    defaultScanDepth: number
    defaultTokenBudget: number
    maxEntries: number
    enableCaching: boolean
  }
  assets: {
    caching: {
      enabled: boolean
      maxSize: number
      maxEntries: number
      strategy: 'lru' | 'ttl'
    }
    loaders: {
      embedded: boolean
      http: boolean
      ccdefault: boolean
      data: boolean
    }
  }
  performance: {
    maxConcurrentRenders: number
    maxConcurrentLoads: number
    enableParallelProcessing: boolean
    cacheSize: number
  }
  logging: {
    level: 'error' | 'warn' | 'info' | 'debug'
    enableProfiling: boolean
    logSlowOperations: boolean
    slowThreshold: number
  }
}
```

## Factory Interface

```typescript
interface CCV3SystemFactory {
  /**
   * Create new CCV3 system instance
   * @param config - System configuration
   * @returns CCV3 system instance
   */
  create(config?: Partial<SystemConfig>): CCV3System

  /**
   * Get default configuration
   * @returns Default system configuration
   */
  getDefaultConfig(): SystemConfig

  /**
   * Validate configuration
   * @param config - Configuration to validate
   * @returns Validation result
   */
  validateConfig(config: unknown): ConfigValidationResult
}

interface ConfigValidationResult {
  valid: boolean
  errors?: ConfigValidationError[]
  warnings?: ConfigValidationWarning[]
}

interface ConfigValidationError {
  path: string
  message: string
  expected?: string
  actual?: unknown
}

interface ConfigValidationWarning {
  path: string
  message: string
  suggestion?: string
}
```

## Event System

```typescript
interface SystemEventEmitter {
  /**
   * Subscribe to event
   * @param event - Event name
   * @param handler - Event handler
   * @returns Unsubscribe function
   */
  on<T = unknown>(event: SystemEvent, handler: EventHandler<T>): () => void

  /**
   * Subscribe to event once
   * @param event - Event name
   * @param handler - Event handler
   * @returns Promise resolving to event data
   */
  once<T = unknown>(event: SystemEvent): Promise<T>

  /**
   * Emit event
   * @param event - Event name
   * @param data - Event data
   */
  emit<T = unknown>(event: SystemEvent, data: T): void
}

type SystemEvent =
  | 'card.loaded'
  | 'card.unloaded'
  | 'card.error'
  | 'template.rendered'
  | 'lorebook.updated'
  | 'asset.loaded'
  | 'asset.error'
  | 'validation.failed'
  | 'system.error'
  | 'system.stats'

type EventHandler<T> = (data: T) => void | Promise<void>
```

## Error Types

```typescript
class CCV3SystemError extends CCV3Error {
  component?: string
  instanceId?: string
  cause?: Error
}

class CharacterCardLoadError extends CCV3SystemError {
  code: CharacterCardLoadErrorCode
  source: CharacterCardSource
  format?: FileFormat
  cause?: Error
}

type CharacterCardLoadErrorCode =
  | 'FILE_NOT_FOUND'
  | 'INVALID_FORMAT'
  | 'PARSING_FAILED'
  | 'VALIDATION_FAILED'
  | 'UNSUPPORTED_FORMAT'
  | 'ACCESS_DENIED'
  | 'CORRUPTED_DATA'
  | 'DEPENDENCY_MISSING'
  | 'TIMEOUT'

class TemplateRenderError extends CCV3SystemError {
  code: TemplateRenderErrorCode
  template: string | TemplateID
  instanceId: string
  cause?: Error
}

type TemplateRenderErrorCode =
  | 'TEMPLATE_NOT_FOUND'
  | 'COMPILATION_FAILED'
  | 'RENDER_FAILED'
  | 'CONTEXT_MISSING'
  | 'LOREBOOK_ERROR'
  | 'TIMEOUT'
  | 'MEMORY_ERROR'

class LorebookError extends CCV3SystemError {
  code: LorebookErrorCode
  instanceId: string
  entryId?: string | number
  cause?: Error
}

type LorebookErrorCode =
  | 'INVALID_ENTRY'
  | 'MATCHING_FAILED'
  | 'DECORATOR_ERROR'
  | 'TOKEN_BUDGET_EXCEEDED'
  | 'NO_MATCHES_FOUND'

class AssetError extends CCV3SystemError {
  code: AssetErrorCode
  uri: AssetURI
  instanceId: string
  cause?: Error
}

type AssetErrorCode =
  | 'ASSET_NOT_FOUND'
  | 'LOAD_FAILED'
  | 'CACHE_MISS'
  | 'INVALID_URI'
  | 'TOO_LARGE'
  | 'FORMAT_ERROR'
  | 'ACCESS_DENIED'
```

## Error Specifications

```typescript
// FILE_NOT_FOUND
{
  code: 'FILE_NOT_FOUND',
  message: 'Character card file not found: /path/to/card.json',
  source: '/path/to/card.json',
  component: 'parser'
}

// VALIDATION_FAILED
{
  code: 'VALIDATION_FAILED',
  message: 'Character card validation failed',
  component: 'validator',
  errors: [
    {
      instancePath: '/data/name',
      message: 'Field is required'
    }
  ]
}

// TEMPLATE_NOT_FOUND
{
  code: 'TEMPLATE_NOT_FOUND',
  message: 'Template not found: fantasy-adventure',
  template: 'fantasy-adventure',
  component: 'template-engine'
}

// LOREBOOK_ERROR
{
  code: 'LOREBOOK_ERROR',
  message: 'Lorebook matching failed',
  instanceId: 'card-123',
  entryId: 5,
  cause: 'Invalid regex pattern'
}
```

## Testing Requirements

System must pass:

1. **End-to-end workflows**:
   - Load card → render prompt
   - Load card → update lorebook → render
   - Load card with assets → get asset

2. **Multiple formats**:
   - JSON loading
   - CHARX loading
   - PNG loading
   - Auto-detection

3. **Error handling**:
   - Invalid files
   - Network errors
   - Validation failures
   - Timeout errors

4. **Performance**:
   - Concurrent loads
   - Large files
   - Many assets
   - Memory management

5. **Integration**:
   - All modules working together
   - Proper error propagation
   - State management
   - Event handling

## Implementation Status

- [x] Contract defined
- [ ] Implementation
- [ ] Integration tests
- [ ] Validated
