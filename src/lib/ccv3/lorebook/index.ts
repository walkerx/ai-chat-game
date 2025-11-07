/**
 * Lorebook Module - Main Entry Point
 * 
 * Orchestrates the lorebook matching system including:
 * - Decorator parsing and validation
 * - Entry matching against chat context
 * - Token budget management
 * - Lorebook update operations
 * - Integration with template engine
 */

import pino from 'pino'
import {
  LorebookEntry,
  MatchingContext,
  MatchingResult,
  LorebookUpdater,
  LorebookUpdateResult,
  LorebookMatcher,
  LorebookError
} from './types'
import { createLorebookMatcher } from './matcher'
import { createTokenBudgetCalculator } from './token-budget'
import { createDecoratorParser } from './decorators'

// Configure logger
const logger = pino({
  name: 'ccv3-lorebook',
  level: process.env.LOG_LEVEL || 'info'
})

/**
 * Implementation of LorebookUpdater
 */
export class CCV3LorebookUpdater implements LorebookUpdater {
  private matcher: LorebookMatcher
  private tokenCalculator = createTokenBudgetCalculator()

  constructor(matcher?: LorebookMatcher) {
    this.matcher = matcher || createLorebookMatcher()
  }

  /**
   * Update lorebook entries based on context
   */
  async update(
    entries: LorebookEntry[],
    context: MatchingContext
  ): Promise<LorebookUpdateResult> {
    logger.debug(
      { entryCount: entries.length, turnCount: context.turnCount },
      'Updating lorebook entries'
    )

    // Parse decorators for all entries
    const parser = createDecoratorParser()
    for (const entry of entries) {
      if (!entry._decorators) {
        try {
          entry._decorators = await parser.parse(entry.content)
        } catch (error) {
          logger.warn(
            { entryId: entry.id, error: error instanceof Error ? error.message : error },
            'Failed to parse decorators for entry'
          )
          entry._decorators = new Map()
        }
      }
    }

    // Match entries against context
    const matchPromises = entries.map(entry => this.matcher.match(entry, context))
    const matchResults = await Promise.all(matchPromises)

    // Filter matching results
    const matchingResults = matchResults.filter(r => r.matches)

    // Calculate total tokens
    const totalTokens = matchingResults.reduce((sum, r) => sum + r.tokens, 0)

    // Get token budget from context
    const budget = context.tokenBudget || 2000

    // Fit entries to budget
    const fittedResults = await this.tokenCalculator.fitEntriesToBudget(
      matchResults,
      budget
    )

    // Count statistics
    const entriesMatched = matchingResults.length
    const entriesRejected = entries.length - entriesMatched
    const constantEntries = fittedResults.filter(r => 
      r.entry.constant || r.decorators?.get('constant')?.value === true
    ).length

    // Update _lastMatched for matched entries
    for (const result of fittedResults) {
      result.entry._lastMatched = Date.now()
      result.entry._matchCount = (result.entry._matchCount || 0) + 1
    }

    const result: LorebookUpdateResult = {
      entries: fittedResults,
      totalTokens,
      withinBudget: totalTokens <= budget,
      appliedDecorators: new Map(fittedResults.map(r => [r.entry.id?.toString() || r.entry.name || '', r.decorators || new Map()])),
      metadata: {
        entriesMatched,
        entriesRejected,
        constantEntries,
        budgetUsed: totalTokens,
        budgetLimit: budget
      }
    }

    logger.debug(
      {
        ...result.metadata
      },
      'Lorebook update completed'
    )

    return result
  }

  /**
   * Update lorebook with character book and global entries stacked
   */
  async updateWithStacking(
    characterBook: LorebookEntry[],
    globalEntries: LorebookEntry[],
    context: MatchingContext
  ): Promise<LorebookUpdateResult> {
    logger.debug(
      {
        characterBookCount: characterBook.length,
        globalEntriesCount: globalEntries.length
      },
      'Stacking lorebook entries'
    )

    // Merge character book and global entries
    const allEntries = [...characterBook, ...globalEntries]

    // Perform update
    const result = await this.update(allEntries, context)

    // Annotate metadata with stacking info
    result.metadata = {
      ...result.metadata,
      characterBookEntries: characterBook.length,
      globalEntries: globalEntries.length,
      stackingEnabled: true
    }

    return result
  }

  /**
   * Get the lorebook matcher instance
   */
  getMatcher(): LorebookMatcher {
    return this.matcher
  }

  /**
   * Set the lorebook matcher instance
   */
  setMatcher(matcher: LorebookMatcher): void {
    this.matcher = matcher
    logger.debug('Updated lorebook matcher')
  }

  /**
   * Add global entry to matcher
   */
  addGlobalEntry(entry: LorebookEntry): void {
    this.matcher.addGlobalEntry(entry)
  }

  /**
   * Remove global entry from matcher
   */
  removeGlobalEntry(id: string | number): void {
    this.matcher.removeGlobalEntry(id)
  }

  /**
   * Get all global entries
   */
  getGlobalEntries(): LorebookEntry[] {
    return this.matcher.getGlobalEntries()
  }

  /**
   * Clear all global entries
   */
  clearGlobalEntries(): void {
    this.matcher.clearGlobalEntries()
  }
}

/**
 * Lorebook Integration with Template Engine
 */
export class TemplateLorebookIntegration {
  private updater: LorebookUpdater

  constructor(updater?: LorebookUpdater) {
    this.updater = updater || new CCV3LorebookUpdater()
  }

  /**
   * Render lorebook entries for template injection
   */
  async renderLorebookForTemplate(
    characterBook: LorebookEntry[],
    context: MatchingContext,
    options?: {
      includeComments?: boolean
      position?: 'before_char' | 'after_char' | 'both'
      format?: 'plain' | 'markdown' | 'json'
    }
  ): Promise<string> {
    const {
      includeComments = true,
      position = 'both',
      format = 'plain'
    } = options || {}

    // Update lorebook
    const result = await this.updater.update(characterBook, context)

    // Separate by position
    const beforeChar: MatchingResult[] = []
    const afterChar: MatchingResult[] = []
    const both: MatchingResult[] = []

    for (const entryResult of result.entries) {
      const entryPos = entryResult.position || 'after_char'
      
      if (entryPos === 'before_char') {
        beforeChar.push(entryResult)
      } else if (entryPos === 'after_char') {
        afterChar.push(entryResult)
      } else {
        both.push(entryResult)
      }
    }

    // Build output
    let output = ''

    // Add before_char entries
    if (position === 'before_char' || position === 'both') {
      if (beforeChar.length > 0 || both.length > 0) {
        output += '=== LOREBOOK (BEFORE CHARACTER) ===\n\n'
        output += this.renderEntries([...beforeChar, ...both], format, includeComments)
        output += '\n\n'
      }
    }

    // Add after_char entries
    if (position === 'after_char' || position === 'both') {
      if (afterChar.length > 0 || both.length > 0) {
        output += '=== LOREBOOK (AFTER CHARACTER) ===\n\n'
        output += this.renderEntries([...afterChar, ...both], format, includeComments)
        output += '\n\n'
      }
    }

    // Add metadata
    output += `<!-- Lorebook: ${result.metadata.entriesMatched} entries, ${result.totalTokens} tokens -->\n`

    return output
  }

  /**
   * Render entries in specified format
   */
  private renderEntries(
    entries: MatchingResult[],
    format: 'plain' | 'markdown' | 'json',
    includeComments: boolean
  ): string {
    switch (format) {
      case 'json':
        return JSON.stringify(entries.map(e => ({
          name: e.entry.name,
          content: e.entry.content,
          score: e.score,
          tokens: e.tokens
        })), null, 2)

      case 'markdown':
        return entries.map(e => {
          let entry = `## ${e.entry.name || 'Entry'}\n\n${e.entry.content}\n\n`
          if (includeComments && e.entry.comment) {
            entry += `> ${e.entry.comment}\n\n`
          }
          entry += `*Score: ${e.score.toFixed(2)}, Tokens: ${e.tokens}*\n`
          return entry
        }).join('\n')

      case 'plain':
      default:
        return entries.map(e => {
          let entry = e.entry.content
          if (includeComments && e.entry.comment) {
            entry += `\n\n[${e.entry.comment}]`
          }
          return entry
        }).join('\n\n')
    }
  }
}

/**
 * Create a lorebook updater instance
 */
export function createLorebookUpdater(matcher?: LorebookMatcher): LorebookUpdater {
  return new CCV3LorebookUpdater(matcher)
}

/**
 * Create template lorebook integration instance
 */
export function createTemplateLorebookIntegration(updater?: LorebookUpdater): TemplateLorebookIntegration {
  return new TemplateLorebookIntegration(updater)
}

/**
 * Update lorebook entries (convenience function)
 */
export async function updateLorebookEntries(
  entries: LorebookEntry[],
  context: MatchingContext
): Promise<LorebookUpdateResult> {
  const updater = createLorebookUpdater()
  return updater.update(entries, context)
}

/**
 * Update lorebook with stacking (convenience function)
 */
export async function updateLorebookWithStacking(
  characterBook: LorebookEntry[],
  globalEntries: LorebookEntry[],
  context: MatchingContext
): Promise<LorebookUpdateResult> {
  const updater = createLorebookUpdater()
  return updater.updateWithStacking(characterBook, globalEntries, context)
}

/**
 * Render lorebook for template (convenience function)
 */
export async function renderLorebookForTemplate(
  characterBook: LorebookEntry[],
  context: MatchingContext,
  options?: {
    includeComments?: boolean
    position?: 'before_char' | 'after_char' | 'both'
    format?: 'plain' | 'markdown' | 'json'
  }
): Promise<string> {
  const integration = createTemplateLorebookIntegration()
  return integration.renderLorebookForTemplate(characterBook, context, options)
}

// Export all types and utilities
export * from './types'
export * from './matcher'
export * from './token-budget'
export * from './decorators'
