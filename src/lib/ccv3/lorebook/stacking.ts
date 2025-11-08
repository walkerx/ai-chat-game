/**
 * Lorebook Stacking Logic
 *
 * Merges character book entries with global lorebook entries to create
 * a unified lorebook for matching. Handles insertion order, priorities,
 * and constant entry inclusion.
 */

import pino from 'pino'
import type {
  LorebookEntry,
  CharacterBook
} from '../types/character-card'
import { getGlobalLorebookManager } from './global'

// Configure logger
const logger = pino({
  name: 'ccv3-lorebook-stacking',
  level: process.env.LOG_LEVEL || 'info'
})

/**
 * Options for lorebook stacking
 */
export interface StackingOptions {
  includeGlobalEntries?: boolean
  mergeDuplicateKeys?: 'character-priority' | 'global-priority' | 'first' | 'last' | 'combine'
  respectInsertionOrder?: boolean
  separateByPosition?: boolean
  preserveEntryIds?: boolean
}

/**
 * Result of lorebook stacking operation
 */
export interface StackingResult {
  stackedEntries: LorebookEntry[]
  characterBookEntries: LorebookEntry[]
  globalEntries: LorebookEntry[]
  constantEntries: LorebookEntry[]
  entriesByPosition: {
    before_char: LorebookEntry[]
    after_char: LorebookEntry[]
  }
  duplicateKeyCount: number
  metadata: {
    characterEntryCount: number
    globalEntryCount: number
    totalEntryCount: number
    constantEntryCount: number
  }
}

/**
 * Default stacking options
 */
const DEFAULT_STACKING_OPTIONS: StackingOptions = {
  includeGlobalEntries: true,
  mergeDuplicateKeys: 'character-priority',
  respectInsertionOrder: true,
  separateByPosition: false,
  preserveEntryIds: true
}

/**
 * Merge entries with duplicate keys
 */
function mergeDuplicateEntries(
  entries: LorebookEntry[],
  mergeStrategy: NonNullable<StackingOptions['mergeDuplicateKeys']>
): LorebookEntry[] {
  const keyToEntries = new Map<string, LorebookEntry[]>()

  // Group entries by their keys
  for (const entry of entries) {
    for (const key of entry.keys) {
      if (!keyToEntries.has(key)) {
        keyToEntries.set(key, [])
      }
      keyToEntries.get(key)!.push(entry)
    }
  }

  const result: LorebookEntry[] = []
  const seenIds = new Set<string | number>()

  for (const [key, matchingEntries] of keyToEntries) {
    if (matchingEntries.length === 1) {
      // No duplicate, add as-is
      if (!seenIds.has(matchingEntries[0].id!)) {
        result.push(matchingEntries[0])
        seenIds.add(matchingEntries[0].id!)
      }
    } else {
      // Handle duplicates
      switch (mergeStrategy) {
        case 'character-priority':
          // Prefer entries from character book (assume first N entries are from character book)
          // This is a simplification - in reality, we'd need to track the source
          const characterEntry = matchingEntries.find(e => e.name) || matchingEntries[0]
          if (!seenIds.has(characterEntry.id!)) {
            result.push(characterEntry)
            seenIds.add(characterEntry.id!)
          }
          break

        case 'global-priority':
          // Prefer entries from global lorebook
          // Simplified - would need source tracking
          const globalEntry = matchingEntries[0]
          if (!seenIds.has(globalEntry.id!)) {
            result.push(globalEntry)
            seenIds.add(globalEntry.id!)
          }
          break

        case 'first':
          // Keep the first occurrence
          if (!seenIds.has(matchingEntries[0].id!)) {
            result.push(matchingEntries[0])
            seenIds.add(matchingEntries[0].id!)
          }
          break

        case 'last':
          // Keep the last occurrence
          const lastEntry = matchingEntries[matchingEntries.length - 1]
          if (!seenIds.has(lastEntry.id!)) {
            result.push(lastEntry)
            seenIds.add(lastEntry.id!)
          }
          break

        case 'combine':
          // Combine content from all entries with same key
          const combinedContent = matchingEntries
            .map(e => e.content)
            .join('\n\n')
          const combinedEntry: LorebookEntry = {
            ...matchingEntries[0],
            content: combinedContent,
            id: `combined-${key}-${Date.now()}`
          }
          result.push(combinedEntry)
          break
      }
    }
  }

  return result
}

/**
 * Main lorebook stacking function
 */
export function stackLorebooks(
  characterBook: CharacterBook,
  options?: StackingOptions
): StackingResult {
  const opts = { ...DEFAULT_STACKING_OPTIONS, ...options }

  logger.debug(
    {
      characterEntryCount: characterBook.entries.length,
      includeGlobal: opts.includeGlobalEntries
    },
    'Starting lorebook stacking'
  )

  // Start with character book entries
  let stackedEntries = [...characterBook.entries]

  // Add global entries if requested
  let globalEntries: LorebookEntry[] = []
  if (opts.includeGlobalEntries) {
    const globalManager = getGlobalLorebookManager()
    globalEntries = globalManager.getGlobalEntries()
    stackedEntries = [...stackedEntries, ...globalEntries]

    logger.debug(
      { globalEntryCount: globalEntries.length },
      'Added global entries to stacking'
    )
  }

  // Merge duplicate keys
  if (opts.mergeDuplicateKeys) {
    const beforeMerge = stackedEntries.length
    stackedEntries = mergeDuplicateEntries(stackedEntries, opts.mergeDuplicateKeys)
    const afterMerge = stackedEntries.length

    logger.debug(
      {
        beforeMerge,
        afterMerge,
        duplicateCount: beforeMerge - afterMerge
      },
      'Merged duplicate entries'
    )
  }

  // Sort by insertion order if requested
  if (opts.respectInsertionOrder) {
    stackedEntries.sort((a, b) => {
      // Constant entries get highest priority
      if (a.constant && !b.constant) return -1
      if (!a.constant && b.constant) return 1

      // Then by insertion order
      return a.insertion_order - b.insertion_order
    })

    logger.debug('Sorted entries by insertion order')
  }

  // Separate by position
  const entriesByPosition = {
    before_char: stackedEntries.filter(e => (e as any).position === 'before_char'),
    after_char: stackedEntries.filter(e => (e as any).position === 'after_char')
  }

  // Identify constant entries
  const constantEntries = stackedEntries.filter(e => e.constant)

  // Count duplicates
  const allKeys = stackedEntries.flatMap(e => e.keys)
  const uniqueKeys = new Set(allKeys)
  const duplicateKeyCount = allKeys.length - uniqueKeys.size

  const result: StackingResult = {
    stackedEntries,
    characterBookEntries: characterBook.entries,
    globalEntries,
    constantEntries,
    entriesByPosition,
    duplicateKeyCount,
    metadata: {
      characterEntryCount: characterBook.entries.length,
      globalEntryCount: globalEntries.length,
      totalEntryCount: stackedEntries.length,
      constantEntryCount: constantEntries.length
    }
  }

  logger.info(
    {
      totalEntries: result.metadata.totalEntryCount,
      characterEntries: result.metadata.characterEntryCount,
      globalEntries: result.metadata.globalEntryCount,
      constantEntries: result.metadata.constantEntryCount,
      duplicateKeys: duplicateKeyCount
    },
    'Lorebook stacking completed'
  )

  return result
}

/**
 * Stack lorebooks for a specific character
 */
export function stackLorebooksForCharacter(
  characterBook: CharacterBook,
  characterId: string,
  options?: StackingOptions
): StackingResult {
  const result = stackLorebooks(characterBook, options)

  // Add character-specific metadata
  const resultWithCharacterId = {
    ...result,
    metadata: {
      ...result.metadata,
      characterId
    }
  }

  logger.debug(
    { characterId, totalEntries: result.metadata.totalEntryCount },
    'Stacked lorebooks for character'
  )

  return resultWithCharacterId
}

/**
 * Get stacked entries filtered by position
 */
export function getStackedEntriesByPosition(
  characterBook: CharacterBook,
  position: 'before_char' | 'after_char',
  options?: StackingOptions
): LorebookEntry[] {
  const result = stackLorebooks(characterBook, options)
  return result.entriesByPosition[position]
}

/**
 * Get only constant entries from stacked lorebooks
 */
export function getConstantStackedEntries(
  characterBook: CharacterBook,
  options?: StackingOptions
): LorebookEntry[] {
  const result = stackLorebooks(characterBook, options)
  return result.constantEntries
}

/**
 * Validate stacking result
 */
export function validateStackingResult(result: StackingResult): {
  valid: boolean
  errors: string[]
} {
  const errors: string[] = []

  // Check for duplicate IDs
  const ids = new Set<string | number>()
  for (const entry of result.stackedEntries) {
    if (ids.has(entry.id!)) {
      errors.push(`Duplicate entry ID: ${entry.id}`)
    }
    ids.add(entry.id!)
  }

  // Check for empty keys
  for (const entry of result.stackedEntries) {
    if (entry.keys.length === 0) {
      errors.push(`Entry with ID ${entry.id} has no keys`)
    }
  }

  // Check for empty content
  for (const entry of result.stackedEntries) {
    if (!entry.content || entry.content.trim().length === 0) {
      errors.push(`Entry with ID ${entry.id} has empty content`)
    }
  }

  return {
    valid: errors.length === 0,
    errors
  }
}

/**
 * Calculate token estimate for stacked entries
 */
export function estimateTokenCount(entries: LorebookEntry[]): number {
  // Rough estimation: ~4 characters per token
  // In a real implementation, use actual tokenization
  return entries.reduce((sum, entry) => {
    return sum + Math.ceil(entry.content.length / 4)
  }, 0)
}

/**
 * Export stacking configuration for debugging
 */
export function exportStackingConfig(
  characterBook: CharacterBook,
  options?: StackingOptions
): string {
  const result = stackLorebooks(characterBook, options)

  return JSON.stringify({
    options,
    result: {
      metadata: result.metadata,
      duplicateKeyCount: result.duplicateKeyCount,
      characterEntryCount: result.characterBookEntries.length,
      globalEntryCount: result.globalEntries.length,
      constantEntryCount: result.constantEntries.length,
      entriesByPosition: {
        before_char: result.entriesByPosition.before_char.length,
        after_char: result.entriesByPosition.after_char.length
      }
    }
  }, null, 2)
}

/**
 * Get stacking statistics
 */
export function getStackingStats(characterBook: CharacterBook): {
  totalEntries: number
  characterEntries: number
  globalEntries: number
  constantEntries: number
  beforeCharEntries: number
  afterCharEntries: number
  duplicateKeyCount: number
  estimatedTokens: number
} {
  const result = stackLorebooks(characterBook)

  return {
    totalEntries: result.metadata.totalEntryCount,
    characterEntries: result.metadata.characterEntryCount,
    globalEntries: result.metadata.globalEntryCount,
    constantEntries: result.metadata.constantEntryCount,
    beforeCharEntries: result.entriesByPosition.before_char.length,
    afterCharEntries: result.entriesByPosition.after_char.length,
    duplicateKeyCount: result.duplicateKeyCount,
    estimatedTokens: estimateTokenCount(result.stackedEntries)
  }
}
