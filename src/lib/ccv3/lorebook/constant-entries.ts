/**
 * Constant Entry Handler
 *
 * Ensures that entries marked with constant=true are always included in the
 * final lorebook result, regardless of context matching. This provides a
 * mechanism for always-visible entries like world-building information.
 */

import pino from 'pino'
import type { LorebookEntry } from '../types/character-card'

// Configure logger
const logger = pino({
  name: 'ccv3-constant-entries',
  level: process.env.LOG_LEVEL || 'info'
})

/**
 * Options for constant entry handling
 */
export interface ConstantEntryOptions {
  enforceConstantInclusion?: boolean
  countConstantTowardsBudget?: boolean
  prioritizeConstantEntries?: boolean
  allowConstantOverrides?: boolean
}

/**
 * Result of constant entry processing
 */
export interface ConstantEntryResult {
  constantEntries: LorebookEntry[]
  nonConstantEntries: LorebookEntry[]
  allEntries: LorebookEntry[]
  constantCount: number
  nonConstantCount: number
  metadata: {
    totalEntries: number
    constantTokenEstimate: number
    nonConstantTokenEstimate: number
  }
}

/**
 * Default options
 */
const DEFAULT_OPTIONS: ConstantEntryOptions = {
  enforceConstantInclusion: true,
  countConstantTowardsBudget: true,
  prioritizeConstantEntries: true,
  allowConstantOverrides: false
}

/**
 * Filter constant entries from a list
 */
export function getConstantEntries(entries: LorebookEntry[]): LorebookEntry[] {
  return entries.filter(entry => entry.constant === true)
}

/**
 * Filter non-constant entries from a list
 */
export function getNonConstantEntries(entries: LorebookEntry[]): LorebookEntry[] {
  return entries.filter(entry => entry.constant !== true)
}

/**
 * Process entries with constant entry handling
 */
export function processConstantEntries(
  allEntries: LorebookEntry[],
  options?: ConstantEntryOptions
): ConstantEntryResult {
  const opts = { ...DEFAULT_OPTIONS, ...options }

  logger.debug(
    { totalEntries: allEntries.length },
    'Processing constant entries'
  )

  // Separate constant and non-constant entries
  const constantEntries = getConstantEntries(allEntries)
  const nonConstantEntries = getNonConstantEntries(allEntries)

  logger.debug(
    {
      constantCount: constantEntries.length,
      nonConstantCount: nonConstantEntries.length
    },
    'Separated constant and non-constant entries'
  )

  // Sort constant entries by insertion order
  const sortedConstantEntries = [...constantEntries].sort((a, b) => {
    return a.insertion_order - b.insertion_order
  })

  // Sort non-constant entries by insertion order
  const sortedNonConstantEntries = [...nonConstantEntries].sort((a, b) => {
    return a.insertion_order - b.insertion_order
  })

  // Combine entries based on options
  let combinedEntries: LorebookEntry[]

  if (opts.prioritizeConstantEntries) {
    // Constant entries first, then non-constant
    combinedEntries = [...sortedConstantEntries, ...sortedNonConstantEntries]
  } else {
    // Interleave based on insertion order
    combinedEntries = mergeByInsertionOrder(sortedConstantEntries, sortedNonConstantEntries)
  }

  const result: ConstantEntryResult = {
    constantEntries: sortedConstantEntries,
    nonConstantEntries: sortedNonConstantEntries,
    allEntries: combinedEntries,
    constantCount: sortedConstantEntries.length,
    nonConstantCount: sortedNonConstantEntries.length,
    metadata: {
      totalEntries: combinedEntries.length,
      constantTokenEstimate: estimateTokenCount(sortedConstantEntries),
      nonConstantTokenEstimate: estimateTokenCount(sortedNonConstantEntries)
    }
  }

  logger.info(
    {
      constantCount: result.constantCount,
      nonConstantCount: result.nonConstantCount,
      totalCount: result.metadata.totalEntries
    },
    'Constant entry processing completed'
  )

  return result
}

/**
 * Merge two lists of entries by insertion order
 */
function mergeByInsertionOrder(
  constantEntries: LorebookEntry[],
  nonConstantEntries: LorebookEntry[]
): LorebookEntry[] {
  const result: LorebookEntry[] = []
  let constantIndex = 0
  let nonConstantIndex = 0

  while (constantIndex < constantEntries.length || nonConstantIndex < nonConstantEntries.length) {
    const nextConstant = constantEntries[constantIndex]
    const nextNonConstant = nonConstantEntries[nonConstantIndex]

    if (nextConstant && (!nextNonConstant || nextConstant.insertion_order <= nextNonConstant.insertion_order)) {
      result.push(nextConstant)
      constantIndex++
    } else if (nextNonConstant) {
      result.push(nextNonConstant)
      nonConstantIndex++
    }
  }

  return result
}

/**
 * Ensure constant entries are always included
 * Filters out non-constant entries while preserving all constant entries
 */
export function enforceConstantInclusion(
  entries: LorebookEntry[],
  matchedEntries: LorebookEntry[],
  options?: ConstantEntryOptions
): LorebookEntry[] {
  const opts = { ...DEFAULT_OPTIONS, ...options }

  if (!opts.enforceConstantInclusion) {
    return matchedEntries
  }

  const constantEntries = getConstantEntries(entries)
  const matchedNonConstant = getNonConstantEntries(matchedEntries)

  // Always include all constant entries
  const result = [...constantEntries, ...matchedNonConstant]

  logger.debug(
    {
      originalMatched: matchedEntries.length,
      constantCount: constantEntries.length,
      finalResult: result.length
    },
    'Enforced constant entry inclusion'
  )

  return result
}

/**
 * Check if an entry is constant
 */
export function isConstant(entry: LorebookEntry): boolean {
  return entry.constant === true
}

/**
 * Make an entry constant
 */
export function makeEntryConstant(entry: LorebookEntry): LorebookEntry {
  return {
    ...entry,
    constant: true
  }
}

/**
 * Make an entry non-constant
 */
export function makeEntryNonConstant(entry: LorebookEntry): LorebookEntry {
  const { constant, ...entryWithoutConstant } = entry
  return entryWithoutConstant
}

/**
 * Count constant entries in a list
 */
export function countConstantEntries(entries: LorebookEntry[]): number {
  return entries.filter(e => e.constant).length
}

/**
 * Get constant entries by position
 */
export function getConstantEntriesByPosition(
  entries: LorebookEntry[],
  position: 'before_char' | 'after_char'
): LorebookEntry[] {
  return entries.filter(e => e.constant && (e as any).position === position)
}

/**
 * Validate constant entry configuration
 */
export function validateConstantEntries(entries: LorebookEntry[]): {
  valid: boolean
  errors: string[]
  warnings: string[]
} {
  const errors: string[] = []
  const warnings: string[] = []

  const constantEntries = getConstantEntries(entries)

  if (constantEntries.length === 0) {
    warnings.push('No constant entries found')
  }

  // Check for constant entries without proper content
  for (const entry of constantEntries) {
    if (!entry.content || entry.content.trim().length === 0) {
      errors.push(`Constant entry with ID ${entry.id} has empty content`)
    }

    if (!entry.keys || entry.keys.length === 0) {
      warnings.push(`Constant entry with ID ${entry.id} has no keys (acceptable for constant entries)`)
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings
  }
}

/**
 * Calculate token count for constant entries
 */
export function calculateConstantTokenUsage(
  entries: LorebookEntry[],
  options?: ConstantEntryOptions
): number {
  const opts = { ...DEFAULT_OPTIONS, ...options }

  if (!opts.countConstantTowardsBudget) {
    return 0
  }

  const constantEntries = getConstantEntries(entries)
  return estimateTokenCount(constantEntries)
}

/**
 * Estimate token count for entries
 */
function estimateTokenCount(entries: LorebookEntry[]): number {
  // Rough estimation: ~4 characters per token
  // In a real implementation, use actual tokenization
  return entries.reduce((sum, entry) => {
    return sum + Math.ceil(entry.content.length / 4)
  }, 0)
}

/**
 * Get constant entry statistics
 */
export function getConstantEntryStats(entries: LorebookEntry[]): {
  totalCount: number
  beforeCharCount: number
  afterCharCount: number
  estimatedTokens: number
  percentage: number
} {
  const constantEntries = getConstantEntries(entries)
  const beforeChar = getConstantEntriesByPosition(constantEntries, 'before_char')
  const afterChar = getConstantEntriesByPosition(constantEntries, 'after_char')
  const estimatedTokens = estimateTokenCount(constantEntries)

  return {
    totalCount: constantEntries.length,
    beforeCharCount: beforeChar.length,
    afterCharCount: afterChar.length,
    estimatedTokens,
    percentage: entries.length > 0 ? (constantEntries.length / entries.length) * 100 : 0
  }
}

/**
 * Export constant entry configuration
 */
export function exportConstantEntries(entries: LorebookEntry[]): string {
  const constantEntries = getConstantEntries(entries)
  const stats = getConstantEntryStats(entries)

  return JSON.stringify({
    constantEntries: constantEntries.map(e => ({
      id: e.id,
      name: e.name,
      keys: e.keys,
      position: (e as any).position,
      insertion_order: e.insertion_order
    })),
    statistics: stats
  }, null, 2)
}
