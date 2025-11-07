/**
 * Lorebook Public API
 *
 * Public API for managing character books and global lorebook entries.
 * This is the main interface that applications should use to interact with
 * the lorebook system.
 */

import pino from 'pino'
import type {
  LorebookEntry,
  CharacterBook,
  CharacterCardV3,
  MatchingContext,
  LorebookUpdateResult
} from '../types/character-card'
import { getGlobalLorebookManager } from './global'
import { getGlobalLorebookRegistry } from './registry'
import { getGlobalCharacterBookLifecycleManager } from './lifecycle'
import { stackLorebooks } from './stacking'
import { getConstantEntries, enforceConstantInclusion } from './constant-entries'
import { CCV3LorebookUpdater } from './index'

// Configure logger
const logger = pino({
  name: 'ccv3-lorebook-api',
  level: process.env.LOG_LEVEL || 'info'
})

/**
 * Lorebook API Configuration
 */
export interface LorebookApiConfig {
  maxGlobalEntries?: number
  maxCharacterBooks?: number
  enableCaching?: boolean
  autoCleanup?: boolean
}

/**
 * Lorebook API Statistics
 */
export interface LorebookApiStats {
  globalEntries: {
    count: number
    constantCount: number
    memoryUsage: number
  }
  characterBooks: {
    registered: number
    loaded: number
    totalEntries: number
    totalMemory: number
  }
  matching: {
    totalMatches: number
    averageScore: number
    cacheHitRate: number
  }
}

/**
 * Public Lorebook API
 */
export class LorebookApi {
  private globalManager = getGlobalLorebookManager()
  private registry = getGlobalLorebookRegistry()
  private lifecycleManager = getGlobalCharacterBookLifecycleManager()
  private updater = new CCV3LorebookUpdater()
  private config: LorebookApiConfig

  constructor(config?: LorebookApiConfig) {
    this.config = {
      maxGlobalEntries: 10000,
      maxCharacterBooks: 100,
      enableCaching: true,
      autoCleanup: true,
      ...config
    }

    logger.info(
      { config: this.config },
      'Initialized lorebook API'
    )
  }

  // ========================================================================
  // Global Lorebook Entry Management
  // ========================================================================

  /**
   * Add a global lorebook entry
   */
  addGlobalEntry(entry: LorebookEntry): void {
    if (this.globalManager.getGlobalEntryCount() >= (this.config.maxGlobalEntries || 10000)) {
      throw new Error('Maximum number of global entries reached')
    }

    this.globalManager.addGlobalEntry(entry)

    logger.info(
      { entryId: entry.id, entryName: entry.name },
      'Added global lorebook entry via API'
    )
  }

  /**
   * Add multiple global lorebook entries
   */
  addMultipleGlobalEntries(entries: LorebookEntry[]): void {
    if (this.globalManager.getGlobalEntryCount() + entries.length > (this.config.maxGlobalEntries || 10000)) {
      throw new Error('Adding these entries would exceed the maximum number of global entries')
    }

    for (const entry of entries) {
      this.addGlobalEntry(entry)
    }

    logger.info(
      { entryCount: entries.length },
      'Added multiple global lorebook entries via API'
    )
  }

  /**
   * Remove a global lorebook entry
   */
  removeGlobalEntry(id: string | number): void {
    this.globalManager.removeGlobalEntry(id)

    logger.info(
      { entryId: id },
      'Removed global lorebook entry via API'
    )
  }

  /**
   * Get all global lorebook entries
   */
  getGlobalEntries(): LorebookEntry[] {
    return this.globalManager.getGlobalEntries()
  }

  /**
   * Clear all global lorebook entries
   */
  clearGlobalEntries(): void {
    this.globalManager.clearGlobalEntries()

    logger.info('Cleared all global lorebook entries via API')
  }

  /**
   * Get global entry by ID
   */
  getGlobalEntry(id: string | number): LorebookEntry | undefined {
    return this.globalManager.getGlobalEntry(id)
  }

  // ========================================================================
  // Character Book Management
  // ========================================================================

  /**
   * Register a character book
   */
  registerCharacterBook(characterId: string, book: CharacterBook): void {
    if (this.registry.getBookCount() >= (this.config.maxCharacterBooks || 100)) {
      throw new Error('Maximum number of character books reached')
    }

    this.registry.registerCharacterBook(characterId, book)

    logger.info(
      { characterId, entryCount: book.entries.length },
      'Registered character book via API'
    )
  }

  /**
   * Unregister a character book
   */
  unregisterCharacterBook(characterId: string): void {
    this.registry.unregisterCharacterBook(characterId)

    logger.info(
      { characterId },
      'Unregistered character book via API'
    )
  }

  /**
   * Get a character book
   */
  getCharacterBook(characterId: string): CharacterBook | undefined {
    return this.registry.getCharacterBook(characterId)
  }

  /**
   * List all registered character books
   */
  listCharacterBooks(): string[] {
    return this.registry.listCharacterBooks()
  }

  /**
   * Update a character book
   */
  updateCharacterBook(characterId: string, updates: Partial<CharacterBook>): boolean {
    const result = this.registry.updateCharacterBook(characterId, updates)

    if (result) {
      logger.debug(
        { characterId },
        'Updated character book via API'
      )
    }

    return result
  }

  /**
   * Load character book from character card
   */
  async loadCharacterBookFromCard(characterId: string, card: CharacterCardV3): Promise<CharacterBook | null> {
    try {
      await this.lifecycleManager.loadBook(characterId, card)
      const book = this.lifecycleManager.getCharacterBook(characterId)

      if (book) {
        // Also register with registry
        this.registerCharacterBook(characterId, book)

        logger.info(
          { characterId, entryCount: book.entries.length },
          'Loaded character book from card via API'
        )
      }

      return book || null
    } catch (error) {
      logger.error(
        {
          characterId,
          error: error instanceof Error ? error.message : error
        },
        'Failed to load character book from card'
      )
      throw error
    }
  }

  // ========================================================================
  // Lorebook Stacking
  // ========================================================================

  /**
   * Stack character book with global entries
   */
  stackLorebooks(
    characterId: string,
    options?: {
      includeGlobalEntries?: boolean
      mergeDuplicateKeys?: 'character-priority' | 'global-priority' | 'first' | 'last' | 'combine'
    }
  ): LorebookEntry[] | null {
    const book = this.registry.getCharacterBook(characterId)

    if (!book) {
      logger.warn(
        { characterId },
        'Character book not found for stacking'
      )
      return null
    }

    const result = require('./stacking').stackLorebooks(book, {
      includeGlobalEntries: options?.includeGlobalEntries !== false,
      mergeDuplicateKeys: options?.mergeDuplicateKeys || 'character-priority'
    })

    logger.debug(
      {
        characterId,
        totalEntries: result.metadata.totalEntryCount
      },
      'Stacked lorebooks via API'
    )

    return result.stackedEntries
  }

  // ========================================================================
  // Lorebook Updating and Matching
  // ========================================================================

  /**
   * Update lorebook entries based on context
   */
  async updateLorebook(
    characterId: string,
    context: MatchingContext
  ): Promise<LorebookUpdateResult | null> {
    const book = this.registry.getCharacterBook(characterId)

    if (!book) {
      logger.warn(
        { characterId },
        'Character book not found for updating'
      )
      return null
    }

    // Get stacked entries
    const stackedEntries = this.stackLorebooks(characterId)
    if (!stackedEntries) {
      return null
    }

    // Create temporary LorebookEntry objects for the updater
    const entries = stackedEntries.map((entry, index) => ({
      ...entry,
      id: entry.id || `temp-${index}`
    }))

    // Update lorebook
    const result = await this.updater.update(entries, context)

    logger.info(
      {
        characterId,
        matchedEntries: result.metadata.entriesMatched,
        totalTokens: result.totalTokens
      },
      'Updated lorebook via API'
    )

    return result
  }

  // ========================================================================
  // Utility Methods
  // ========================================================================

  /**
   * Get constant entries from all sources
   */
  getAllConstantEntries(characterId?: string): LorebookEntry[] {
    const constantEntries: LorebookEntry[] = []

    // Get constant entries from character book
    if (characterId) {
      const book = this.registry.getCharacterBook(characterId)
      if (book) {
        constantEntries.push(...getConstantEntries(book.entries))
      }
    } else {
      // Get from all registered character books
      for (const bookData of this.registry.getAllCharacterBooks()) {
        constantEntries.push(...getConstantEntries(bookData.book.entries))
      }
    }

    // Get constant entries from global lorebook
    constantEntries.push(...this.globalManager.getConstantGlobalEntries())

    logger.debug(
      { characterId, constantCount: constantEntries.length },
      'Retrieved constant entries via API'
    )

    return constantEntries
  }

  /**
   * Find entries by key across all sources
   */
  findEntriesByKey(key: string, characterId?: string): Array<{
    source: 'character' | 'global'
    characterId?: string
    entries: LorebookEntry[]
  }> {
    const results: Array<{
      source: 'character' | 'global'
      characterId?: string
      entries: LorebookEntry[]
    }> = []

    // Search in character books
    if (characterId) {
      const book = this.registry.getCharacterBook(characterId)
      if (book) {
        const matchingEntries = book.entries.filter(e => e.keys.includes(key))
        if (matchingEntries.length > 0) {
          results.push({
            source: 'character',
            characterId,
            entries: matchingEntries
          })
        }
      }
    } else {
      // Search all character books
      for (const bookData of this.registry.getAllCharacterBooks()) {
        const matchingEntries = bookData.book.entries.filter(e => e.keys.includes(key))
        if (matchingEntries.length > 0) {
          results.push({
            source: 'character',
            characterId: bookData.characterId,
            entries: matchingEntries
          })
        }
      }
    }

    // Search in global entries
    const globalEntries = this.globalManager.getGlobalEntries()
    const matchingGlobal = globalEntries.filter(e => e.keys.includes(key))
    if (matchingGlobal.length > 0) {
      results.push({
        source: 'global',
        entries: matchingGlobal
      })
    }

    return results
  }

  /**
   * Get API statistics
   */
  getStatistics(): LorebookApiStats {
    const globalStats = this.globalManager.getMemoryStats()
    const registryStats = this.registry.getStatistics()
    const lifecycleStats = this.lifecycleManager.getStatistics()

    return {
      globalEntries: {
        count: globalStats.entryCount,
        constantCount: globalStats.constantEntryCount,
        memoryUsage: globalStats.memoryUsageBytes
      },
      characterBooks: {
        registered: registryStats.registeredBookCount,
        loaded: lifecycleStats.loadedBookCount,
        totalEntries: registryStats.totalEntries,
        totalMemory: lifecycleStats.totalMemoryUsage
      },
      matching: {
        totalMatches: 0, // TODO: Track this
        averageScore: 0, // TODO: Calculate this
        cacheHitRate: 0 // TODO: Calculate this
      }
    }
  }

  /**
   * Export all lorebook data
   */
  exportLorebooks(): string {
    const data = {
      exportedAt: Date.now(),
      version: '1.0.0',
      globalEntries: this.globalManager.getGlobalEntries(),
      characterBooks: this.registry.getAllCharacterBooks(),
      statistics: this.getStatistics()
    }

    return JSON.stringify(data, null, 2)
  }

  /**
   * Import lorebook data
   */
  importLorebooks(jsonString: string): void {
    try {
      const data = JSON.parse(jsonString)

      // Clear existing data
      this.clearAll()

      // Import global entries
      if (data.globalEntries) {
        this.addMultipleGlobalEntries(data.globalEntries)
      }

      // Import character books
      if (data.characterBooks) {
        for (const cb of data.characterBooks) {
          this.registerCharacterBook(cb.characterId, cb.book)
        }
      }

      logger.info(
        { importedAt: data.exportedAt },
        'Imported lorebook data via API'
      )
    } catch (error) {
      logger.error(
        { error: error instanceof Error ? error.message : error },
        'Failed to import lorebook data'
      )
      throw new Error('Invalid lorebook data')
    }
  }

  /**
   * Clear all lorebook data
   */
  clearAll(): void {
    this.clearGlobalEntries()
    this.registry.clearRegistry()
    this.lifecycleManager.clearAllBooks()

    logger.info('Cleared all lorebook data via API')
  }

  /**
   * Cleanup old data
   */
  cleanup(): void {
    this.registry.cleanup()
    this.lifecycleManager.cleanupUnusedBooks()

    logger.info('Performed lorebook cleanup via API')
  }
}

/**
 * Create a lorebook API instance
 */
export function createLorebookApi(config?: LorebookApiConfig): LorebookApi {
  return new LorebookApi(config)
}

/**
 * Global singleton instance
 */
let globalApiInstance: LorebookApi | null = null

export function getGlobalLorebookApi(): LorebookApi {
  if (!globalApiInstance) {
    globalApiInstance = new LorebookApi()
  }
  return globalApiInstance
}

export function resetGlobalLorebookApi(): void {
  globalApiInstance = null
  logger.debug('Reset lorebook API singleton')
}
