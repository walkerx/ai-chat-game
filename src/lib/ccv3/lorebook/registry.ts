/**
 * Lorebook Registry
 *
 * Registry for managing multiple character books and their associated data.
 * Provides centralized management, tracking, and coordination of all lorebooks
 * in the system.
 */

import pino from 'pino'
import type {
  CharacterCardV3,
  CharacterBook,
  CharacterBookRegistry as ICharacterBookRegistry,
  LorebookEntry
} from '../types/character-card'
import { getGlobalCharacterBookLifecycleManager } from './lifecycle'
import { getGlobalLorebookManager } from './global'

// Configure logger
const logger = pino({
  name: 'ccv3-lorebook-registry',
  level: process.env.LOG_LEVEL || 'info'
})

/**
 * Registry entry metadata
 */
interface RegistryEntry {
  characterId: string
  characterName: string
  book: CharacterBook
  registeredAt: number
  lastUsed: number
  usageCount: number
  isActive: boolean
}

/**
 * Lorebook Registry Implementation
 */
export class CCV3LorebookRegistry implements ICharacterBookRegistry {
  private entries: Map<string, RegistryEntry> = new Map()
  private lifecycleManager = getGlobalCharacterBookLifecycleManager()
  private globalManager = getGlobalLorebookManager()

  /**
   * Register a character book
   */
  registerCharacterBook(characterId: string, book: CharacterBook): void {
    if (this.entries.has(characterId)) {
      logger.warn(
        { characterId },
        'Character book already registered, overwriting'
      )
    }

    const entry: RegistryEntry = {
      characterId,
      characterName: `Character ${characterId}`,
      book: { ...book },
      registeredAt: Date.now(),
      lastUsed: Date.now(),
      usageCount: 0,
      isActive: true
    }

    this.entries.set(characterId, entry)

    // Also register with lifecycle manager
    this.lifecycleManager.loadBook(characterId, {
      spec: 'chara_card_v3',
      spec_version: '3.0',
      data: {
        name: entry.characterName,
        description: '',
        tags: [],
        creator: '',
        character_version: '1.0.0',
        mes_example: '',
        extensions: {},
        system_prompt: '',
        post_history_instructions: '',
        first_mes: '',
        alternate_greetings: [],
        personality: '',
        scenario: '',
        creator_notes: '',
        character_book: book,
        assets: [],
        group_only_greetings: []
      }
    } as CharacterCardV3)

    logger.info(
      {
        characterId,
        entryCount: book.entries.length
      },
      'Registered character book'
    )
  }

  /**
   * Unregister a character book
   */
  unregisterCharacterBook(characterId: string): void {
    if (!this.entries.has(characterId)) {
      logger.warn(
        { characterId },
        'Attempted to unregister non-existent character book'
      )
      return
    }

    const entry = this.entries.get(characterId)!
    this.entries.delete(characterId)

    // Unload from lifecycle manager
    this.lifecycleManager.unloadBook(characterId)

    logger.info(
      {
        characterId,
        registeredDuration: Date.now() - entry.registeredAt,
        usageCount: entry.usageCount
      },
      'Unregistered character book'
    )
  }

  /**
   * Get a registered character book
   */
  getCharacterBook(characterId: string): CharacterBook | undefined {
    const entry = this.entries.get(characterId)

    if (!entry) {
      return undefined
    }

    // Update usage statistics
    entry.lastUsed = Date.now()
    entry.usageCount++

    return entry.book
  }

  /**
   * List all registered character book IDs
   */
  listCharacterBooks(): string[] {
    return Array.from(this.entries.keys())
  }

  /**
   * Get all registered character books
   */
  getAllCharacterBooks(): Array<{
    characterId: string
    characterName: string
    book: CharacterBook
    registeredAt: number
    lastUsed: number
    usageCount: number
  }> {
    return Array.from(this.entries.values()).map(entry => ({
      characterId: entry.characterId,
      characterName: entry.characterName,
      book: entry.book,
      registeredAt: entry.registeredAt,
      lastUsed: entry.lastUsed,
      usageCount: entry.usageCount
    }))
  }

  /**
   * Clear the entire registry
   */
  clearRegistry(): void {
    const count = this.entries.size
    this.entries.clear()

    // Also clear lifecycle manager
    this.lifecycleManager.clearAllBooks()

    logger.info(
      { clearedCount: count },
      'Cleared lorebook registry'
    )
  }

  /**
   * Get the number of registered character books
   */
  getBookCount(): number {
    return this.entries.size
  }

  /**
   * Update a registered character book
   */
  updateCharacterBook(characterId: string, updates: Partial<CharacterBook>): boolean {
    const entry = this.entries.get(characterId)

    if (!entry) {
      logger.warn(
        { characterId },
        'Attempted to update non-existent character book'
      )
      return false
    }

    // Update the book
    entry.book = {
      ...entry.book,
      ...updates
    }

    // Update lifecycle manager
    this.lifecycleManager.updateBook(characterId, updates)

    entry.lastUsed = Date.now()

    logger.debug(
      { characterId },
      'Updated character book in registry'
    )

    return true
  }

  /**
   * Check if a character book is registered
   */
  hasCharacterBook(characterId: string): boolean {
    return this.entries.has(characterId)
  }

  /**
   * Get registry statistics
   */
  getStatistics(): {
    registeredBookCount: number
    totalEntries: number
    totalConstantEntries: number
    globalEntryCount: number
    averageEntriesPerBook: number
    mostUsedBook: string | null
    leastUsedBook: string | null
    totalUsageCount: number
    books: Array<{
      characterId: string
      characterName: string
      entryCount: number
      usageCount: number
      registeredAt: number
      lastUsed: number
    }>
  } {
    const allBooks = this.getAllCharacterBooks()
    const totalEntries = allBooks.reduce((sum, b) => sum + b.book.entries.length, 0)
    const totalConstantEntries = allBooks.reduce((sum, b) => {
      return sum + b.book.entries.filter(e => e.constant).length
    }, 0)

    // Find most and least used
    let mostUsedBook: string | null = null
    let leastUsedBook: string | null = null
    let maxUsage = -1
    let minUsage = Infinity

    for (const book of allBooks) {
      if (book.usageCount > maxUsage) {
        maxUsage = book.usageCount
        mostUsedBook = book.characterId
      }
      if (book.usageCount < minUsage) {
        minUsage = book.usageCount
        leastUsedBook = book.characterId
      }
    }

    const totalUsageCount = allBooks.reduce((sum, b) => sum + b.usageCount, 0)

    return {
      registeredBookCount: this.entries.size,
      totalEntries,
      totalConstantEntries,
      globalEntryCount: this.globalManager.getGlobalEntryCount(),
      averageEntriesPerBook: this.entries.size > 0 ? totalEntries / this.entries.size : 0,
      mostUsedBook,
      leastUsedBook,
      totalUsageCount,
      books: allBooks.map(b => ({
        characterId: b.characterId,
        characterName: b.characterName,
        entryCount: b.book.entries.length,
        usageCount: b.usageCount,
        registeredAt: b.registeredAt,
        lastUsed: b.lastUsed
      }))
    }
  }

  /**
   * Register multiple character books at once
   */
  registerMultipleBooks(books: Array<{ characterId: string; book: CharacterBook }>): void {
    for (const { characterId, book } of books) {
      this.registerCharacterBook(characterId, book)
    }

    logger.info(
      { registeredCount: books.length },
      'Registered multiple character books'
    )
  }

  /**
   * Get character books filtered by criteria
   */
  getCharacterBooksFiltered(criteria: {
    minEntries?: number
    maxEntries?: number
    hasConstantEntries?: boolean
    activeOnly?: boolean
  }): Array<{ characterId: string; book: CharacterBook }> {
    let filtered = Array.from(this.entries.values())

    if (criteria.minEntries !== undefined) {
      filtered = filtered.filter(e => e.book.entries.length >= criteria.minEntries!)
    }

    if (criteria.maxEntries !== undefined) {
      filtered = filtered.filter(e => e.book.entries.length <= criteria.maxEntries!)
    }

    if (criteria.hasConstantEntries) {
      filtered = filtered.filter(e => e.book.entries.some(entry => entry.constant))
    }

    if (criteria.activeOnly) {
      filtered = filtered.filter(e => e.isActive)
    }

    return filtered.map(e => ({
      characterId: e.characterId,
      book: e.book
    }))
  }

  /**
   * Export registry state
   */
  exportRegistry(): string {
    const data = {
      version: '1.0.0',
      exportedAt: Date.now(),
      statistics: this.getStatistics(),
      globalEntries: this.globalManager.getGlobalEntries()
    }

    return JSON.stringify(data, null, 2)
  }

  /**
   * Import registry state
   */
  importRegistry(jsonString: string): void {
    try {
      const data = JSON.parse(jsonString)

      if (data.version !== '1.0.0') {
        throw new Error('Unsupported registry version')
      }

      // Clear existing registry
      this.clearRegistry()

      // Import global entries if present
      if (data.globalEntries) {
        this.globalManager.clearGlobalEntries()
        for (const entry of data.globalEntries) {
          this.globalManager.addGlobalEntry(entry)
        }
      }

      logger.info(
        { importedAt: data.exportedAt },
        'Imported registry state'
      )
    } catch (error) {
      logger.error(
        { error: error instanceof Error ? error.message : error },
        'Failed to import registry'
      )
      throw new Error('Invalid registry data')
    }
  }

  /**
   * Find character books by entry key
   */
  findCharacterBooksByKey(key: string): Array<{
    characterId: string
    matchingEntries: LorebookEntry[]
  }> {
    const results: Array<{ characterId: string; matchingEntries: LorebookEntry[] }> = []

    for (const [characterId, entry] of this.entries) {
      const matchingEntries = entry.book.entries.filter(e => e.keys.includes(key))
      if (matchingEntries.length > 0) {
        results.push({
          characterId,
          matchingEntries
        })
      }
    }

    return results
  }

  /**
   * Get combined lorebook from multiple character books
   */
  getCombinedLorebook(characterIds: string[]): LorebookEntry[] {
    const combinedEntries: LorebookEntry[] = []

    for (const characterId of characterIds) {
      const book = this.getCharacterBook(characterId)
      if (book) {
        // Mark entries with character ID to avoid conflicts
        const markedEntries = book.entries.map(entry => ({
          ...entry,
          id: entry.id ? `${characterId}-${entry.id}` : `${characterId}-${Date.now()}-${Math.random()}`
        }))
        combinedEntries.push(...markedEntries)
      }
    }

    // Add global entries
    combinedEntries.push(...this.globalManager.getGlobalEntries())

    return combinedEntries
  }

  /**
   * Cleanup old/unused character books
   */
  cleanup(maxAgeMs?: number, minUsageCount?: number): void {
    const ageThreshold = maxAgeMs || 60 * 60 * 1000 // 1 hour default
    const usageThreshold = minUsageCount || 0
    const now = Date.now()

    const toUnregister: string[] = []

    for (const [characterId, entry] of this.entries) {
      const isOld = now - entry.lastUsed > ageThreshold
      const isUnused = entry.usageCount <= usageThreshold

      if (isOld && isUnused) {
        toUnregister.push(characterId)
      }
    }

    for (const characterId of toUnregister) {
      this.unregisterCharacterBook(characterId)
    }

    if (toUnregister.length > 0) {
      logger.info(
        { cleanedCount: toUnregister.length },
        'Cleaned up old character books'
      )
    }
  }
}

/**
 * Create a lorebook registry instance
 */
export function createLorebookRegistry(): ICharacterBookRegistry {
  return new CCV3LorebookRegistry()
}

/**
 * Global singleton instance
 */
let globalRegistryInstance: CCV3LorebookRegistry | null = null

export function getGlobalLorebookRegistry(): CCV3LorebookRegistry {
  if (!globalRegistryInstance) {
    globalRegistryInstance = new CCV3LorebookRegistry()
  }
  return globalRegistryInstance
}

export function resetGlobalLorebookRegistry(): void {
  globalRegistryInstance = null
  logger.debug('Reset lorebook registry singleton')
}
