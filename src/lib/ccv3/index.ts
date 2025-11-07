/**
 * CCV3 Template System - Main Entry Point
 *
 * This is the public API surface for the CCV3 template system.
 * It provides a unified interface for all CCV3 functionality.
 */

// ============================================================================
// Configuration
// ============================================================================

export interface SystemConfig {
  validation: {
    strict: boolean
    allowUnknownFields: boolean
    coerceTypes: boolean
  }
  template: {
    maxTokens: number
    strictRendering: boolean
    enableDebugOutput: boolean
  }
  lorebook: {
    defaultScanDepth: number
    defaultTokenBudget: number
    maxEntries: number
  }
  caching: {
    enabled: boolean
    maxSize: number
    ttl: number
  }
  performance: {
    maxRenderTime: number
    enableProfiling: boolean
  }
}

export const DEFAULT_CONFIG: SystemConfig = {
  validation: {
    strict: true,
    allowUnknownFields: false,
    coerceTypes: true
  },
  template: {
    maxTokens: 12000, // Per constitution - GPT-4 limit
    strictRendering: true,
    enableDebugOutput: false
  },
  lorebook: {
    defaultScanDepth: 10,
    defaultTokenBudget: 2000,
    maxEntries: 1000
  },
  caching: {
    enabled: true,
    maxSize: 100, // Max number of cached items
    ttl: 3600000 // 1 hour in milliseconds
  },
  performance: {
    maxRenderTime: 100, // 100ms target per constitution
    enableProfiling: false
  }
}

// ============================================================================
// Core Re-exports
// ============================================================================

// Types
export type {
  CharacterCardV3,
  CharacterAsset,
  Lorebook,
  LorebookEntry,
  ParseResult,
  TemplateRenderContext,
  TemplateRenderResult,
  ValidationResult,
  CharacterCardInstance,
  AssetManager
} from './types'

// Errors
export {
  CCV3Error,
  CharacterCardLoadError,
  ValidationError,
  TemplateRenderError,
  LorebookError,
  AssetError,
  isCCV3Error,
  isCharacterCardLoadError,
  isValidationError,
  isTemplateRenderError,
  isLorebookError,
  isAssetError
} from './types/errors'

// Validation
export {
  CCV3Validator,
  createValidator,
  getDefaultValidator,
  quickValidateCharacterCard,
  quickValidateLorebook
} from './validation/validator'

export {
  CCV3AJVValidator,
  createAJVValidator,
  getDefaultAJVValidator
} from './validation/ajv'

// Schemas
export {
  CCV3_SCHEMA,
  LOREBOOK_SCHEMA,
  getCCV3Schema,
  isValidCCV3Schema
} from './validation/schema'

// Import types for use in this file
import type { CharacterCardV3 as CharacterCardV3Type, Lorebook as LorebookType } from './types'
import { createValidator as createValidatorFn } from './validation/validator'

// ============================================================================
// System Factory
// ============================================================================

/**
 * Options for creating a CCV3 system instance
 */
export interface CCV3SystemOptions {
  config?: Partial<SystemConfig>
  enableCaching?: boolean
  enableProfiling?: boolean
}

/**
 * Create a new CCV3 system instance
 *
 * This is the main entry point for using the CCV3 template system.
 * It initializes all necessary components with the provided configuration.
 */
export function createCCV3System(options: CCV3SystemOptions = {}): CCV3System {
  const {
    config = {},
    enableCaching = true,
    enableProfiling = false
  } = options

  // Merge configuration with defaults
  const systemConfig: SystemConfig = {
    validation: {
      ...DEFAULT_CONFIG.validation,
      ...config.validation
    },
    template: {
      ...DEFAULT_CONFIG.template,
      ...config.template
    },
    lorebook: {
      ...DEFAULT_CONFIG.lorebook,
      ...config.lorebook
    },
    caching: {
      ...DEFAULT_CONFIG.caching,
      ...config.caching
    },
    performance: {
      ...DEFAULT_CONFIG.performance,
      ...config.performance
    }
  }

  // Override caching and profiling based on options
  systemConfig.caching.enabled = enableCaching
  systemConfig.performance.enableProfiling = enableProfiling

  // Create system instance
  return new CCV3SystemImpl(systemConfig)
}

/**
 * Get the default CCV3 system instance
 *
 * Uses a singleton pattern for convenience. Configuration cannot be changed
 * for the default instance.
 */
let defaultSystem: CCV3System | null = null

export function getDefaultCCV3System(): CCV3System {
  if (!defaultSystem) {
    defaultSystem = createCCV3System({
      enableCaching: true,
      enableProfiling: false
    })
  }
  return defaultSystem
}

// ============================================================================
// System Interface
// ============================================================================

/**
 * Main interface for the CCV3 template system
 */
export interface CCV3System {
  // Configuration
  getConfig(): SystemConfig
  updateConfig(updates: Partial<SystemConfig>): void

  // Validation
  validateCharacterCard(data: unknown): Promise<import('./types').ValidationResult<CharacterCardV3Type>>
  validateLorebook(data: unknown): Promise<import('./types').ValidationResult<LorebookType>>

  // Statistics and cache
  getStats(): SystemStats
  clearCache(): void
  reset(): void
}

/**
 * System statistics
 */
export interface SystemStats {
  validator: {
    schemas: number
    compiledSchemas: number
    cacheSize: number
  }
  cache: {
    enabled: boolean
    size: number
    maxSize: number
    hitRate: number
  }
  performance: {
    renderTime: number
    memoryUsage: number
    uptime: number
  }
  version: {
    ccv3: string
    schema: string
  }
}

/**
 * Internal implementation
 */
class CCV3SystemImpl implements CCV3System {
  private config: SystemConfig
  private validator: import('./validation/validator').CCV3Validator
  private stats: SystemStats
  private createdAt: number

  constructor(config: SystemConfig) {
    this.config = config
    this.validator = createValidatorFn()
    this.createdAt = Date.now()
    this.stats = this.initializeStats()
  }

  getConfig(): SystemConfig {
    return { ...this.config }
  }

  updateConfig(updates: Partial<SystemConfig>): void {
    this.config = {
      validation: { ...this.config.validation, ...updates.validation },
      template: { ...this.config.template, ...updates.template },
      lorebook: { ...this.config.lorebook, ...updates.lorebook },
      caching: { ...this.config.caching, ...updates.caching },
      performance: { ...this.config.performance, ...updates.performance }
    }
    this.stats = this.initializeStats()
  }

  async validateCharacterCard(data: unknown) {
    return this.validator.validateCharacterCard(data)
  }

  async validateLorebook(data: unknown) {
    return this.validator.validateLorebook(data)
  }

  getStats(): SystemStats {
    const validatorStats = this.validator.getStats()
    const now = Date.now()

    return {
      validator: {
        schemas: validatorStats.schemas,
        compiledSchemas: validatorStats.ajvStats.compiledSchemas,
        cacheSize: 0 // TODO: Implement cache statistics
      },
      cache: {
        enabled: this.config.caching.enabled,
        size: 0, // TODO: Implement cache statistics
        maxSize: this.config.caching.maxSize,
        hitRate: 0 // TODO: Implement cache hit rate
      },
      performance: {
        renderTime: 0, // TODO: Track render time
        memoryUsage: 0, // TODO: Implement memory tracking
        uptime: now - this.createdAt
      },
      version: {
        ccv3: '3.0',
        schema: '1.0.0'
      }
    }
  }

  clearCache(): void {
    this.validator.clearCache()
  }

  reset(): void {
    this.clearCache()
    this.stats = this.initializeStats()
  }

  private initializeStats(): SystemStats {
    const validatorStats = this.validator.getStats()
    const now = Date.now()

    return {
      validator: {
        schemas: validatorStats.schemas,
        compiledSchemas: validatorStats.ajvStats.compiledSchemas,
        cacheSize: 0
      },
      cache: {
        enabled: this.config.caching.enabled,
        size: 0,
        maxSize: this.config.caching.maxSize,
        hitRate: 0
      },
      performance: {
        renderTime: 0,
        memoryUsage: 0,
        uptime: now - this.createdAt
      },
      version: {
        ccv3: '3.0',
        schema: '1.0.0'
      }
    }
  }
}

// ============================================================================
// Version Information
// ============================================================================

export const VERSION = {
  ccv3: '3.0.0',
  schema: '1.0.0',
  api: '1.0.0'
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Check if an object is a valid character card
 */
export function isCharacterCardV3(
  data: unknown
): data is CharacterCardV3Type {
  return (
    typeof data === 'object' &&
    data !== null &&
    'spec' in data &&
    data.spec === 'chara_card_v3' &&
    'spec_version' in data &&
    data.spec_version === '3.0' &&
    'data' in data
  )
}

/**
 * Check if an object is a valid lorebook
 */
export function isLorebook(data: unknown): data is LorebookType {
  return (
    typeof data === 'object' &&
    data !== null &&
    'entries' in data &&
    Array.isArray((data as LorebookType).entries)
  )
}

/**
 * Get the current time as a timestamp
 */
export function getCurrentTimestamp(): number {
  return Date.now()
}

/**
 * Format configuration for display
 */
export function formatConfig(config: SystemConfig): string {
  return JSON.stringify(config, null, 2)
}

/**
 * Validate system configuration
 */
export function validateConfig(config: unknown): config is SystemConfig {
  if (typeof config !== 'object' || config === null) {
    return false
  }

  const c = config as Partial<SystemConfig>

  return (
    typeof c.validation === 'object' &&
    typeof c.template === 'object' &&
    typeof c.lorebook === 'object' &&
    typeof c.caching === 'object' &&
    typeof c.performance === 'object'
  )
}
