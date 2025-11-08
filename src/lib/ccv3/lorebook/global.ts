/**
 * Global Lorebook Manager
 *
 * Manages global lorebook entries that can be stacked with character book entries.
 * Global entries are shared across all character cards and provide world-building
 * information that applies universally.
 */

import pino from 'pino'
import type {
  LorebookEntry,
  GlobalLorebookManager as IGlobalLorebookManager
} from '../types/character-card'

// Configure logger
const logger = pino({
  name: 'ccv3-global-lorebook',
  level: process.env.LOG_LEVEL || 'info'
})

/**
 * Global Lorebook Entry Metadata
 */
interface GlobalLorebookEntryMetadata {
  addedAt: number
  addedBy?: string
  category?: string
  priority?: number
}

/**
 * Global Lorebook Manager Implementation
 */
export class CCV3GlobalLorebookManager implements IGlobalLorebookManager {
  private entries: Map<string | number, {
    entry: LorebookEntry
    metadata: GlobalLorebookEntryMetadata
  }> = new Map()
  private entryOrder: (string | number)[] = []
  private nextOrder = 0

  /**
   * Add a global lorebook entry
   */
  addGlobalEntry(entry: LorebookEntry): void {
    if (!entry.id) {
      throw new Error('Global lorebook entry must have an id')
    }

    // Check for duplicate IDs
    if (this.entries.has(entry.id)) {
      logger.warn(
        { entryId: entry.id, entryName: entry.name },
        'Global lorebook entry with this ID already exists, replacing'
      )
    }

    // Store entry with metadata
    this.entries.set(entry.id, {
      entry: { ...entry },
      metadata: {
        addedAt: Date.now(),
        priority: entry.insertion_order
      }
    })

    // Track insertion order
    if (!this.entryOrder.includes(entry.id)) {
      this.entryOrder.push(entry.id)
    }

    // Update next insertion order
    if (entry.insertion_order >= this.nextOrder) {
      this.nextOrder = entry.insertion_order + 1
    }

    logger.debug(
      {
        entryId: entry.id,
        entryName: entry.name,
        entryCount: this.entries.size
      },
      'Added global lorebook entry'
    )
  }

  /**
   * Remove a global lorebook entry by ID
   */
  removeGlobalEntry(id: string | number): void {
    if (!this.entries.has(id)) {
      logger.warn(
        { entryId: id },
        'Attempted to remove non-existent global lorebook entry'
      )
      return
    }

    const entry = this.entries.get(id)
    this.entries.delete(id)
    this.entryOrder = this.entryOrder.filter(entryId => entryId !== id)

    logger.info(
      {
        entryId: id,
        entryName: entry?.entry.name,
        remainingCount: this.entries.size
      },
      'Removed global lorebook entry'
    )
  }

  /**
   * Get all global lorebook entries
   */
  getGlobalEntries(): LorebookEntry[] {
    // Return entries sorted by insertion order
    return this.entryOrder
      .map(id => this.entries.get(id)?.entry)
      .filter((entry): entry is LorebookEntry => entry !== undefined)
  }

  /**
   * Get global entries filtered by position
   */
  getGlobalEntriesByPosition(position: 'before_char' | 'after_char'): LorebookEntry[] {
    return this.getGlobalEntries().filter(entry => {
      const entryPosition = (entry as any).position
      return entryPosition === position
    })
  }

  /**
   * Get global entries that are constant (always included)
   */
  getConstantGlobalEntries(): LorebookEntry[] {
    return this.getGlobalEntries().filter(entry => entry.constant === true)
  }

  /**
   * Clear all global lorebook entries
   */
  clearGlobalEntries(): void {
    const count = this.entries.size
    this.entries.clear()
    this.entryOrder = []
    this.nextOrder = 0

    logger.info(
      { clearedCount: count },
      'Cleared all global lorebook entries'
    )
  }

  /**
   * Get the total number of global lorebook entries
   */
  getGlobalEntryCount(): number {
    return this.entries.size
  }

  /**
   * Check if a global entry exists
   */
  hasEntry(id: string | number): boolean {
    return this.entries.has(id)
  }

  /**
   * Get a specific global entry by ID
   */
  getGlobalEntry(id: string | number): LorebookEntry | undefined {
    return this.entries.get(id)?.entry
  }

  /**
   * Update an existing global entry
   */
  updateGlobalEntry(id: string | number, updates: Partial<LorebookEntry>): boolean {
    if (!this.entries.has(id)) {
      logger.warn(
        { entryId: id },
        'Attempted to update non-existent global lorebook entry'
      )
      return false
    }

    const current = this.entries.get(id)!
    const updated = {
      ...current.entry,
      ...updates
    }

    // Ensure ID is not changed
    updated.id = id

    // Update insertion order if changed
    if (updates.insertion_order !== undefined) {
      const oldOrder = current.entry.insertion_order
      const newOrder = updates.insertion_order

      if (oldOrder !== newOrder) {
        // Reorder in entryOrder array
        const index = this.entryOrder.indexOf(id)
        if (index > -1) {
          this.entryOrder.splice(index, 1)
        }

        // Insert in correct position based on new order
        const insertPosition = this.entryOrder.findIndex(entryId => {
          const entry = this.entries.get(entryId)
          return entry && entry.entry.insertion_order > newOrder
        })

        if (insertPosition === -1) {
          this.entryOrder.push(id)
        } else {
          this.entryOrder.splice(insertPosition, 0, id)
        }
      }

      // Update nextOrder if necessary
      if (newOrder >= this.nextOrder) {
        this.nextOrder = newOrder + 1
      }
    }

    this.entries.set(id, {
      entry: updated,
      metadata: {
        ...current.metadata,
        addedAt: current.metadata.addedAt // Preserve original add time
      }
    })

    logger.debug(
      { entryId: id, entryName: updated.name },
      'Updated global lorebook entry'
    )

    return true
  }

  /**
   * Bulk add multiple global entries
   */
  addMultipleGlobalEntries(entries: LorebookEntry[]): void {
    for (const entry of entries) {
      this.addGlobalEntry(entry)
    }

    logger.info(
      { addedCount: entries.length, totalCount: this.entries.size },
      'Bulk added global lorebook entries'
    )
  }

  /**
   * Get global entries within a token budget
   * Prioritizes by insertion order and constant entries
   */
  getGlobalEntriesWithinBudget(budget: number): LorebookEntry[] {
    const entries = this.getGlobalEntries()

    // Sort by: constant first (descending priority), then by insertion order
    const sorted = entries.sort((a, b) => {
      // Constant entries first
      if (a.constant && !b.constant) return -1
      if (!a.constant && b.constant) return 1

      // Then by insertion order
      return a.insertion_order - b.insertion_order
    })

    // TODO: This is a simplified version
    // In a real implementation, we'd need to calculate actual token counts
    // For now, we'll just return all entries and let the token budget
    // calculator handle the actual fitting
    return sorted
  }

  /**
   * Get memory usage statistics
   */
  getMemoryStats(): {
    entryCount: number
    entriesByPosition: {
      before_char: number
      after_char: number
    }
    constantEntryCount: number
    memoryUsageBytes: number
  } {
    const entries = this.getGlobalEntries()

    return {
      entryCount: entries.length,
      entriesByPosition: {
        before_char: entries.filter(e => (e as any).position === 'before_char').length,
        after_char: entries.filter(e => (e as any).position === 'after_char').length
      },
      constantEntryCount: entries.filter(e => e.constant).length,
      memoryUsageBytes: this.estimateMemoryUsage(entries)
    }
  }

  /**
   * Export all global entries for serialization
   */
  exportGlobalEntries(): string {
    return JSON.stringify(this.getGlobalEntries(), null, 2)
  }

  /**
   * Import global entries from JSON
   */
  importGlobalEntries(jsonString: string): void {
    try {
      const entries: LorebookEntry[] = JSON.parse(jsonString)
      this.clearGlobalEntries()
      this.addMultipleGlobalEntries(entries)

      logger.info(
        { importedCount: entries.length },
        'Imported global lorebook entries'
      )
    } catch (error) {
      logger.error(
        { error: error instanceof Error ? error.message : error },
        'Failed to import global lorebook entries'
      )
      throw new Error('Invalid JSON format for global lorebook entries')
    }
  }

  /**
   * Estimate memory usage of entries
   */
  private estimateMemoryUsage(entries: LorebookEntry[]): number {
    // Rough estimation based on entry count and average content size
    // In a real implementation, this would use actual memory measurement
    return entries.length * 1000 // ~1KB per entry estimate
  }
}

/**
 * Create a global lorebook manager instance
 */
export function createGlobalLorebookManager(): IGlobalLorebookManager {
  return new CCV3GlobalLorebookManager()
}

/**
 * Global singleton instance for convenience
 * In production, consider using dependency injection instead
 */
let globalManagerInstance: CCV3GlobalLorebookManager | null = null

export function getGlobalLorebookManager(): CCV3GlobalLorebookManager {
  if (!globalManagerInstance) {
    globalManagerInstance = new CCV3GlobalLorebookManager()
  }
  return globalManagerInstance
}

export function resetGlobalLorebookManager(): void {
  globalManagerInstance = null
  logger.debug('Reset global lorebook manager singleton')
}
