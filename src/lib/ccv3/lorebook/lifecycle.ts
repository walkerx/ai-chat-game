/**
 * Character Book Lifecycle Management
 *
 * Manages the lifecycle of character books including:
 * - Loading books from character cards
 * - Updating existing books
 * - Unloading books and freeing memory
 * - Tracking loaded books
 * - Cache management
 */

import pino from 'pino'
import type {
  CharacterCardV3,
  CharacterBook,
  CharacterBookLifecycle as ICharacterBookLifecycle
} from '../types/character-card'

// Configure logger
const logger = pino({
  name: 'ccv3-character-book-lifecycle',
  level: process.env.LOG_LEVEL || 'info'
})

/**
 * Character Book Instance
 */
interface CharacterBookInstance {
  book: CharacterBook
  characterId: string
  loadedAt: number
  lastAccessed: number
  accessCount: number
  memoryUsage: number
}

/**
 * Character Book Lifecycle Manager Implementation
 */
export class CCV3CharacterBookLifecycleManager implements ICharacterBookLifecycle {
  private loadedBooks: Map<string, CharacterBookInstance> = new Map()
  private bookCache: Map<string, CharacterBook> = new Map()
  private maxCacheSize: number
  private maxMemoryUsage: number

  constructor(options?: {
    maxCacheSize?: number
    maxMemoryUsage?: number
  }) {
    this.maxCacheSize = options?.maxCacheSize || 100 // Max 100 books in cache
    this.maxMemoryUsage = options?.maxMemoryUsage || 50 * 1024 * 1024 // 50MB

    logger.debug(
      {
        maxCacheSize: this.maxCacheSize,
        maxMemoryUsage: this.maxMemoryUsage
      },
      'Initialized character book lifecycle manager'
    )
  }

  /**
   * Load a character book from a character card
   */
  async loadBook(characterId: string, card: CharacterCardV3): Promise<CharacterBook> {
    logger.debug({ characterId }, 'Loading character book')

    // Check if book is already loaded
    if (this.isBookLoaded(characterId)) {
      logger.debug({ characterId }, 'Character book already loaded, using cached version')
      return this.getCharacterBook(characterId)!
    }

    // Extract character book from card
    const characterBook = this.extractCharacterBook(card)

    if (!characterBook) {
      logger.warn(
        { characterId },
        'Character card does not have a lorebook/character book'
      )
      // Return empty book instead of throwing
      return this.createEmptyCharacterBook()
    }

    // Validate the character book
    this.validateCharacterBook(characterBook, characterId)

    // Create instance
    const instance: CharacterBookInstance = {
      book: characterBook,
      characterId,
      loadedAt: Date.now(),
      lastAccessed: Date.now(),
      accessCount: 1,
      memoryUsage: this.estimateMemoryUsage(characterBook)
    }

    // Store in loaded books
    this.loadedBooks.set(characterId, instance)

    // Add to cache with LRU eviction
    this.addToCache(characterId, characterBook)

    logger.info(
      {
        characterId,
        entryCount: characterBook.entries.length,
        memoryUsage: instance.memoryUsage
      },
      'Loaded character book successfully'
    )

    return characterBook
  }

  /**
   * Unload a character book
   */
  unloadBook(characterId: string): void {
    if (!this.loadedBooks.has(characterId)) {
      logger.warn({ characterId }, 'Attempted to unload non-existent character book')
      return
    }

    const instance = this.loadedBooks.get(characterId)!
    this.loadedBooks.delete(characterId)
    this.bookCache.delete(characterId)

    logger.info(
      {
        characterId,
        loadedDuration: Date.now() - instance.loadedAt,
        accessCount: instance.accessCount
      },
      'Unloaded character book'
    )
  }

  /**
   * Update a loaded character book
   */
  updateBook(characterId: string, updates: Partial<CharacterBook>): void {
    if (!this.isBookLoaded(characterId)) {
      logger.warn({ characterId }, 'Attempted to update non-existent character book')
      return
    }

    const instance = this.loadedBooks.get(characterId)!
    const updatedBook = {
      ...instance.book,
      ...updates
    } as CharacterBook

    // Validate updated book
    this.validateCharacterBook(updatedBook, characterId)

    // Update instance
    instance.book = updatedBook
    instance.lastAccessed = Date.now()
    instance.memoryUsage = this.estimateMemoryUsage(updatedBook)

    // Update cache
    this.bookCache.set(characterId, updatedBook)

    logger.debug(
      { characterId },
      'Updated character book'
    )
  }

  /**
   * Reload a character book from a character card
   */
  async reloadBook(characterId: string, card: CharacterCardV3): Promise<CharacterBook> {
    logger.info({ characterId }, 'Reloading character book')

    // Unload existing book
    this.unloadBook(characterId)

    // Load new book
    return this.loadBook(characterId, card)
  }

  /**
   * Check if a character book is loaded
   */
  isBookLoaded(characterId: string): boolean {
    return this.loadedBooks.has(characterId)
  }

  /**
   * Get list of loaded character book IDs
   */
  getLoadedBooks(): string[] {
    return Array.from(this.loadedBooks.keys())
  }

  /**
   * Get a loaded character book
   */
  getCharacterBook(characterId: string): CharacterBook | undefined {
    const instance = this.loadedBooks.get(characterId)

    if (!instance) {
      // Try to get from cache
      const cached = this.bookCache.get(characterId)
      if (cached) {
        logger.debug({ characterId }, 'Found character book in cache only')
        return cached
      }
      return undefined
    }

    // Update access statistics
    instance.lastAccessed = Date.now()
    instance.accessCount++

    return instance.book
  }

  /**
   * Get all loaded character books
   */
  getAllLoadedBooks(): Array<{ characterId: string; book: CharacterBook }> {
    return Array.from(this.loadedBooks.entries()).map(([id, instance]) => ({
      characterId: id,
      book: instance.book
    }))
  }

  /**
   * Clear all loaded character books
   */
  clearAllBooks(): void {
    const count = this.loadedBooks.size
    this.loadedBooks.clear()
    this.bookCache.clear()

    logger.info({ clearedCount: count }, 'Cleared all character books')
  }

  /**
   * Get lifecycle statistics
   */
  getStatistics(): {
    loadedBookCount: number
    cachedBookCount: number
    totalMemoryUsage: number
    totalEntries: number
    averageAccessCount: number
    books: Array<{
      characterId: string
      entryCount: number
      memoryUsage: number
      accessCount: number
      loadedAt: number
      lastAccessed: number
    }>
  } {
    const books = Array.from(this.loadedBooks.values()).map(instance => ({
      characterId: instance.characterId,
      entryCount: instance.book.entries.length,
      memoryUsage: instance.memoryUsage,
      accessCount: instance.accessCount,
      loadedAt: instance.loadedAt,
      lastAccessed: instance.lastAccessed
    }))

    const totalMemoryUsage = books.reduce((sum, b) => sum + b.memoryUsage, 0)
    const totalEntries = books.reduce((sum, b) => sum + b.entryCount, 0)
    const averageAccessCount = books.length > 0
      ? books.reduce((sum, b) => sum + b.accessCount, 0) / books.length
      : 0

    return {
      loadedBookCount: this.loadedBooks.size,
      cachedBookCount: this.bookCache.size,
      totalMemoryUsage,
      totalEntries,
      averageAccessCount,
      books
    }
  }

  /**
   * Extract character book from character card
   */
  private extractCharacterBook(card: CharacterCardV3): CharacterBook | null {
    // CCV3 stores lorebook in data.character_book
    if (card.data.character_book) {
      return card.data.character_book
    }

    // Fallback: check if lorebook is in extensions
    if (card.data.extensions && (card.data.extensions as any).lorebook) {
      return (card.data.extensions as any).lorebook
    }

    return null
  }

  /**
   * Validate character book
   */
  private validateCharacterBook(book: CharacterBook, characterId: string): void {
    if (!book) {
      throw new Error(`Character book is null or undefined for character ${characterId}`)
    }

    if (!Array.isArray(book.entries)) {
      throw new Error(`Character book entries must be an array for character ${characterId}`)
    }

    for (const entry of book.entries) {
      if (!entry.keys || entry.keys.length === 0) {
        logger.warn(
          { characterId, entryId: entry.id },
          'Character book entry has no keys'
        )
      }

      if (!entry.content || entry.content.trim().length === 0) {
        throw new Error(`Character book entry with ID ${entry.id} has empty content`)
      }
    }
  }

  /**
   * Create an empty character book
   */
  private createEmptyCharacterBook(): CharacterBook {
    return {
      entries: [],
      extensions: {
        version: 1,
        scanning_depth: 10,
        token_budget: 2000
      }
    }
  }

  /**
   * Estimate memory usage of a character book
   */
  private estimateMemoryUsage(book: CharacterBook): number {
    // Rough estimation: serialize book to JSON and get size
    // In a real implementation, use actual memory profiling
    const jsonString = JSON.stringify(book)
    return jsonString.length * 2 // Assume 2 bytes per character (UTF-16)
  }

  /**
   * Add character book to cache with LRU eviction
   */
  private addToCache(characterId: string, book: CharacterBook): void {
    // If cache is full, evict least recently used
    if (this.bookCache.size >= this.maxCacheSize) {
      this.evictLeastRecentlyUsed()
    }

    this.bookCache.set(characterId, book)
  }

  /**
   * Evict least recently used item from cache
   */
  private evictLeastRecentlyUsed(): void {
    if (this.loadedBooks.size === 0) {
      // If no loaded books, just clear cache
      this.bookCache.clear()
      return
    }

    // Find the least recently accessed loaded book
    let lruId: string | null = null
    let lruTime = Date.now()

    for (const [id, instance] of this.loadedBooks.entries()) {
      if (instance.lastAccessed < lruTime) {
        lruTime = instance.lastAccessed
        lruId = id
      }
    }

    if (lruId) {
      this.bookCache.delete(lruId)
      logger.debug({ characterId: lruId }, 'Evicted character book from cache')
    }
  }

  /**
   * Cleanup old/unused character books
   */
  cleanupUnusedBooks(maxAgeMs?: number): void {
    const ageThreshold = maxAgeMs || 30 * 60 * 1000 // 30 minutes default
    const now = Date.now()

    const toUnload: string[] = []

    for (const [characterId, instance] of this.loadedBooks.entries()) {
      if (now - instance.lastAccessed > ageThreshold) {
        toUnload.push(characterId)
      }
    }

    for (const characterId of toUnload) {
      this.unloadBook(characterId)
    }

    if (toUnload.length > 0) {
      logger.info(
        { cleanedCount: toUnload.length },
        'Cleaned up unused character books'
      )
    }
  }

  /**
   * Check if under memory limit
   */
  isUnderMemoryLimit(): boolean {
    const stats = this.getStatistics()
    return stats.totalMemoryUsage < this.maxMemoryUsage
  }

  /**
   * Get memory limit
   */
  getMemoryLimit(): number {
    return this.maxMemoryUsage
  }

  /**
   * Set memory limit
   */
  setMemoryLimit(bytes: number): void {
    this.maxMemoryUsage = bytes
    logger.debug({ maxMemoryUsage: bytes }, 'Updated memory limit')
  }
}

/**
 * Create a character book lifecycle manager instance
 */
export function createCharacterBookLifecycleManager(
  options?: {
    maxCacheSize?: number
    maxMemoryUsage?: number
  }
): ICharacterBookLifecycle {
  return new CCV3CharacterBookLifecycleManager(options)
}

/**
 * Global singleton instance for convenience
 */
let globalLifecycleInstance: CCV3CharacterBookLifecycleManager | null = null

export function getGlobalCharacterBookLifecycleManager(): CCV3CharacterBookLifecycleManager {
  if (!globalLifecycleInstance) {
    globalLifecycleInstance = new CCV3CharacterBookLifecycleManager()
  }
  return globalLifecycleInstance
}

export function resetGlobalCharacterBookLifecycleManager(): void {
  globalLifecycleInstance = null
  logger.debug('Reset character book lifecycle manager singleton')
}
