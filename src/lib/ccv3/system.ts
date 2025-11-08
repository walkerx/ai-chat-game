/**
 * CCV3System - Main Orchestrator
 *
 * This is the core class that orchestrates all CCV3 modules:
 * - Character card parsing and validation
 * - Template rendering with CBS functions
 * - Asset management
 * - Lorebook integration
 * - Backward compatibility (CCV2 to CCV3)
 * - Event system
 * - State management
 */

import { EventEmitter } from 'events'
import type { CharacterCardV3 } from './types/character-card'
import type { AssetURI } from './assets/types'
import { migrateToCCV3 } from './migration/ccv2-to-ccv3'
import { validateBackwardCompatibility, safeParseCompatibleCard } from './validation/compat'
import { quickValidateCharacterCard } from './validation/validator'
import { CCV3TemplateEngine } from './template'
import type { TemplateRenderContext } from './types/context'
import { CCV3AssetManager } from './assets'

// Type for lorebook entries - simplified
interface LorebookEntry {
  key: string
  content: string
  priority: number
  constant?: boolean
}

// ============================================================================
// Configuration Types
// ============================================================================

export interface SystemConfiguration {
  enableCaching?: boolean
  cacheSize?: number
  maxCacheEntries?: number
  assetManagerConfig?: {
    maxEntries?: number
    maxSize?: number
    ttl?: number
    maxConcurrentLoads?: number
    retryAttempts?: number
    retryDelay?: number
    enableValidation?: boolean
    enablePreloading?: boolean
    enableMetrics?: boolean
  }
  [key: string]: any
}

export const DEFAULT_CONFIG: Required<SystemConfiguration> = {
  enableCaching: true,
  cacheSize: 1024,
  maxCacheEntries: 100,
  assetManagerConfig: {
    maxEntries: 1000,
    maxSize: 50 * 1024 * 1024, // 50MB
    ttl: 60 * 60 * 1000, // 1 hour
    maxConcurrentLoads: 5,
    retryAttempts: 3,
    retryDelay: 1000,
    enableValidation: true,
    enablePreloading: true,
    enableMetrics: true
  }
}

// ============================================================================
// Result Types
// ============================================================================

export interface CardLoadResult {
  success: boolean
  data?: CharacterCardV3['data']
  error?: {
    code: string
    message: string
    details?: any
  }
  warnings?: string[]
}

export interface PromptRenderResult {
  success: boolean
  output?: string
  error?: {
    code: string
    message: string
    details?: any
  }
}

export interface AssetGetResult {
  success: boolean
  data?: Buffer | string
  contentType?: string
  mimeType?: string
  error?: {
    code: string
    message: string
  }
}

export interface LorebookUpdateResult {
  success: boolean
  error?: {
    code: string
    message: string
  }
}

export interface CardValidationResult {
  isValid: boolean
  valid: boolean
  errors?: string[]
  error?: string
}

export interface SystemState {
  loadedCards: CharacterCardV3[]
  cards: CharacterCardV3[]
  cacheStats?: {
    templates: {
      size: number
      maxSize: number
      hitRate: number
    }
  }
  stats?: {
    templateCache: {
      size: number
      maxSize: number
      hitRate: number
    }
  }
}

// ============================================================================
// Main System Class
// ============================================================================

/**
 * CCV3System orchestrates all CCV3 modules into a cohesive public API
 */
export class CCV3System {
  private config: Required<SystemConfiguration>
  private loadedCards: Map<string, CharacterCardV3> = new Map()
  private templateEngine: CCV3TemplateEngine
  private assetManager: CCV3AssetManager
  private eventEmitter: EventEmitter
  private initialized: boolean = false
  private templateCache: Map<string, any> = new Map()

  /**
   * Create a new CCV3System instance
   */
  constructor(config: SystemConfiguration = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config }
    this.templateEngine = new CCV3TemplateEngine({
      enableCaching: this.config.enableCaching,
      cacheSize: this.config.cacheSize,
      maxCacheEntries: this.config.maxCacheEntries
    })
    this.assetManager = new CCV3AssetManager(this.config.assetManagerConfig)
    this.eventEmitter = new EventEmitter()
  }

  /**
   * Initialize the system
   */
  async init(): Promise<void> {
    if (this.initialized) {
      return
    }

    // Initialize asset manager
    await this.assetManager.initialize()

    // Template engine is already initialized in constructor
    this.initialized = true
    this.emit('system.initialized', { config: this.config })
  }

  /**
   * Load a character card (CCV2 or CCV3)
   */
  async loadCharacterCard(card: unknown): Promise<CardLoadResult> {
    try {
      // Handle different input types
      let cardData: unknown = card

      // If it's a string (file path), we would load it here
      // For now, assume it's already parsed JSON
      if (typeof card === 'string') {
        try {
          cardData = JSON.parse(card)
        } catch {
          return {
            success: false,
            error: {
              code: 'INVALID_INPUT',
              message: 'Invalid JSON in card data'
            }
          }
        }
      }

      // If it's a Buffer
      if (Buffer.isBuffer(card)) {
        try {
          cardData = JSON.parse(card.toString('utf-8'))
        } catch {
          return {
            success: false,
            error: {
              code: 'INVALID_INPUT',
              message: 'Invalid JSON in card buffer'
            }
          }
        }
      }

      // Check for backward compatibility (CCV2)
      const compatResult = validateBackwardCompatibility(cardData)

      if (!compatResult.isValid) {
        return {
          success: false,
          error: {
            code: 'VALIDATION_FAILED',
            message: compatResult.errors?.[0] || 'Invalid character card'
          }
        }
      }

      let finalCard: CharacterCardV3
      let warnings: string[] = []

      // Handle CCV2 cards - migrate to CCV3
      if (compatResult.format === 'ccv2') {
        const migrationResult = migrateToCCV3(cardData as any)

        if (!migrationResult.success) {
          return {
            success: false,
            error: {
              code: 'MIGRATION_FAILED',
              message: migrationResult.errors.join('; ')
            }
          }
        }

        finalCard = migrationResult.migratedData as unknown as CharacterCardV3
        warnings = migrationResult.warnings
      } else {
        // CCV3 card - validate
        const parseResult = safeParseCompatibleCard(cardData)

        if (!parseResult.success) {
          return {
            success: false,
            error: {
              code: 'VALIDATION_FAILED',
              message: parseResult.error?.message || 'Invalid character card'
            }
          }
        }

        finalCard = parseResult.data as any as CharacterCardV3
        warnings = parseResult.warnings || []
      }

      // Store the card
      this.loadedCards.set(finalCard.data.name, finalCard)

      // Emit event
      this.emit('card.loaded', {
        name: finalCard.data.name,
        version: finalCard.data.character_version,
        spec: finalCard.spec
      })

      return {
        success: true,
        data: finalCard.data,
        warnings
      }

    } catch (error) {
      return {
        success: false,
        error: {
          code: 'LOAD_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      }
    }
  }

  /**
   * Render a template with the loaded character card and context
   */
  async renderPrompt(template: string, context: any): Promise<PromptRenderResult> {
    try {
      if (!this.initialized) {
        await this.init()
      }

      if (this.loadedCards.size === 0) {
        return {
          success: false,
          error: {
            code: 'NO_CARD_LOADED',
            message: 'No character card loaded. Call loadCharacterCard first.'
          }
        }
      }

      // Get the first loaded card (or we could support multiple cards)
      const card = this.loadedCards.values().next().value

      if (!card) {
        return {
          success: false,
          error: {
            code: 'NO_CARD_LOADED',
            message: 'No character card loaded. Call loadCharacterCard first.'
          }
        }
      }

      // Construct TemplateRenderContext
      const renderContext: TemplateRenderContext = {
        character: card,
        chat: {
          user: context.user || { name: 'User' },
          recentMessages: context.recentMessages || [],
          turnCount: context.turnCount || 0,
          messageCount: context.messageCount
        },
        variables: context.variables || {}
      }

      // Render using template engine
      const result = await this.templateEngine.render(template, renderContext)

      // Emit event
      this.emit('template.rendered', {
        template: template.substring(0, 100),
        output: typeof result === 'string' ? result : JSON.stringify(result),
        cardName: card.data.name
      })

      return {
        success: true,
        output: typeof result === 'string' ? result : JSON.stringify(result, null, 2)
      }

    } catch (error) {
      return {
        success: false,
        error: {
          code: 'RENDER_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      }
    }
  }

  /**
   * Get an asset by URI
   */
  async getAsset(uri: AssetURI): Promise<AssetGetResult> {
    try {
      if (!this.initialized) {
        await this.init()
      }

      // Use the asset manager to get the asset
      const asset = await this.assetManager.getAsset(uri)

      if (asset) {
        // Note: BaseAsset contains metadata only, not the actual data
        // This is a limitation of the current architecture
        return {
          success: true,
          data: Buffer.alloc(0), // Placeholder - actual data not available in BaseAsset
          contentType: asset.metadata?.mimeType || 'application/octet-stream',
          mimeType: asset.metadata?.mimeType || 'application/octet-stream'
        }
      }

      return {
        success: false,
        error: {
          code: 'ASSET_NOT_FOUND',
          message: `Asset not found: ${uri}`
        }
      }

    } catch (error) {
      return {
        success: false,
        error: {
          code: 'ASSET_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      }
    }
  }

  /**
   * Update lorebook entries
   */
  async updateLorebook(entries: LorebookEntry[]): Promise<LorebookUpdateResult> {
    try {
      // Placeholder implementation
      // In a full implementation, this would:
      // - Add entries to the active lorebook
      // - Update existing entries
      // - Apply lorebook to template rendering

      return {
        success: true
      }

    } catch (error) {
      return {
        success: false,
        error: {
          code: 'LOREBOOK_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      }
    }
  }

  /**
   * Validate a character card
   */
  async validateCard(card: unknown): Promise<CardValidationResult> {
    try {
      const result = await quickValidateCharacterCard(card)

      return {
        isValid: result.valid,
        valid: result.valid,
        errors: result.errors || [],
        error: result.valid ? undefined : (result.errors && result.errors.length > 0 ? result.errors[0] : undefined)
      }

    } catch (error) {
      return {
        isValid: false,
        valid: false,
        errors: [error instanceof Error ? error.message : 'Unknown error']
      }
    }
  }

  /**
   * Get current system state
   */
  getState(): SystemState {
    const cards = Array.from(this.loadedCards.values())

    return {
      loadedCards: cards,
      cards,
      cacheStats: {
        templates: {
          size: this.templateCache.size,
          maxSize: this.config.maxCacheEntries,
          hitRate: 0 // Would calculate actual hit rate
        }
      },
      stats: {
        templateCache: {
          size: this.templateCache.size,
          maxSize: this.config.maxCacheEntries,
          hitRate: 0
        }
      }
    }
  }

  /**
   * Event system - listen to events
   */
  on(event: string, handler: (data: any) => void): void {
    this.eventEmitter.on(event, handler)
  }

  /**
   * Event system - emit events
   */
  emit(event: string, data: any): void {
    this.eventEmitter.emit(event, data)
  }

  /**
   * Initialize the system (alternative method name)
   */
  async initialize(): Promise<void> {
    await this.init()
  }

  /**
   * Destroy/cleanup the system
   */
  async destroy(): Promise<void> {
    // Shutdown asset manager
    await this.assetManager.shutdown()

    this.loadedCards.clear()
    this.templateCache.clear()
    this.eventEmitter.removeAllListeners()
    this.initialized = false
  }

  /**
   * Dispose the system (alias for destroy)
   */
  async dispose(): Promise<void> {
    await this.destroy()
  }

  /**
   * Cleanup the system (alias for destroy)
   */
  async cleanup(): Promise<void> {
    await this.destroy()
  }
}
