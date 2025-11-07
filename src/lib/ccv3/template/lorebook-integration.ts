/**
 * Template Engine - Lorebook Integration
 * 
 * Integrates lorebook matching and injection into the template engine.
 * Provides automatic lorebook updates during template rendering.
 */

import pino from 'pino'
import type { CharacterCardV3 } from '../types/character-card'
import type { ChatMessage } from '../types/context'
import { createLorebookUpdater, type LorebookUpdater, type LorebookUpdateResult } from '../lorebook'
import type { LorebookEntry, MatchingContext, MatchingResult } from '../lorebook/types'

// Configure logger
const logger = pino({
  name: 'ccv3-template-lorebook',
  level: process.env.LOG_LEVEL || 'info'
})

/**
 * Lorebook context for template rendering
 */
export interface LorebookContext {
  enabled: boolean
  entries: MatchingResult[]
  totalTokens: number
  withinBudget: boolean
  updateResult?: LorebookUpdateResult
}

/**
 * Lorebook Integration Options
 */
export interface LorebookIntegrationOptions {
  enabled?: boolean
  autoUpdate?: boolean
  tokenBudget?: number
  scanDepth?: number
  includeInTemplate?: boolean
  templateVariableName?: string
  position?: 'before_char' | 'after_char' | 'both'
  format?: 'plain' | 'markdown' | 'json'
}

/**
 * Default lorebook integration options
 */
const DEFAULT_OPTIONS: Required<LorebookIntegrationOptions> = {
  enabled: true,
  autoUpdate: true,
  tokenBudget: 2000,
  scanDepth: 10,
  includeInTemplate: true,
  templateVariableName: 'lorebook',
  position: 'after_char',
  format: 'plain'
}

/**
 * Lorebook Template Integration
 */
export class LorebookTemplateIntegration {
  private updater: LorebookUpdater
  private options: Required<LorebookIntegrationOptions>
  private lastUpdate?: LorebookUpdateResult
  private lastContext?: MatchingContext

  constructor(
    updater?: LorebookUpdater,
    options?: LorebookIntegrationOptions
  ) {
    this.updater = updater || createLorebookUpdater()
    this.options = { ...DEFAULT_OPTIONS, ...options }
  }

  /**
   * Update lorebook based on current context
   */
  async updateLorebook(
    characterBook: LorebookEntry[],
    chatHistory: ChatMessage[],
    currentMessage: string,
    turnCount: number,
    activeGreeting: number = 0,
    globalEntries?: LorebookEntry[]
  ): Promise<LorebookContext> {
    // Create matching context
    const context: MatchingContext = {
      chatHistory,
      currentMessage,
      activeGreeting,
      locale: 'en',
      turnCount,
      tokenBudget: this.options.tokenBudget,
      scanDepth: this.options.scanDepth,
      recursiveScanning: false
    }

    // Check if we need to update
    const needsUpdate = this.needsUpdate(context, characterBook)

    if (!needsUpdate) {
      // Return cached result
      return this.buildLorebookContext(this.lastUpdate!)
    }

    // Update lorebook
    if (globalEntries && globalEntries.length > 0) {
      this.lastUpdate = await this.updater.updateWithStacking(
        characterBook,
        globalEntries,
        context
      )
    } else {
      this.lastUpdate = await this.updater.update(characterBook, context)
    }

    this.lastContext = context

    logger.debug(
      {
        entryCount: this.lastUpdate.entries.length,
        totalTokens: this.lastUpdate.totalTokens,
        withinBudget: this.lastUpdate.withinBudget
      },
      'Lorebook updated for template'
    )

    return this.buildLorebookContext(this.lastUpdate)
  }

  /**
   * Inject lorebook into template context
   */
  injectIntoTemplateContext(
    context: Record<string, unknown>,
    lorebookContext: LorebookContext
  ): void {
    if (!this.options.includeInTemplate) {
      return
    }

    // Add lorebook variable to context
    context[this.options.templateVariableName] = this.buildTemplateVariable(lorebookContext)

    // Add lorebook entries to global context
    context['lorebook_entries'] = lorebookContext.entries.map(e => e.entry)
    context['lorebook_tokens'] = lorebookContext.totalTokens
    context['lorebook_within_budget'] = lorebookContext.withinBudget
  }

  /**
   * Render lorebook for template output
   */
  renderLorebookOutput(lorebookContext: LorebookContext): string {
    if (!this.options.includeInTemplate || lorebookContext.entries.length === 0) {
      return ''
    }

    // Separate by position
    const beforeChar: MatchingResult[] = []
    const afterChar: MatchingResult[] = []

    for (const entryResult of lorebookContext.entries) {
      const entryPos = entryResult.position || 'after_char'
      
      if (entryPos === 'before_char') {
        beforeChar.push(entryResult)
      } else {
        afterChar.push(entryResult)
      }
    }

    // Build output
    let output = ''

    // Add before_char entries
    if (this.options.position === 'before_char' || this.options.position === 'both') {
      if (beforeChar.length > 0) {
        output += this.renderEntries(beforeChar)
        output += '\n\n'
      }
    }

    // Add after_char entries
    if (this.options.position === 'after_char' || this.options.position === 'both') {
      if (afterChar.length > 0) {
        output += this.renderEntries(afterChar)
        output += '\n\n'
      }
    }

    return output
  }

  /**
   * Check if lorebook needs update
   */
  private needsUpdate(context: MatchingContext, characterBook: LorebookEntry[]): boolean {
    // No cached update
    if (!this.lastUpdate || !this.lastContext) {
      return true
    }

    // Different token budget
    if (context.tokenBudget !== this.lastContext.tokenBudget) {
      return true
    }

    // Different scan depth
    if (context.scanDepth !== this.lastContext.scanDepth) {
      return true
    }

    // Turn count increased (entries might have changed)
    if (context.turnCount !== this.lastContext.turnCount) {
      // Only update if enough turns have passed (avoid excessive updates)
      const turnThreshold = 5
      if (context.turnCount - this.lastContext.turnCount >= turnThreshold) {
        return true
      }
    }

    // Current message changed
    if (context.currentMessage !== this.lastContext.currentMessage) {
      return true
    }

    return false
  }

  /**
   * Build lorebook context object
   */
  private buildLorebookContext(updateResult: LorebookUpdateResult): LorebookContext {
    return {
      enabled: this.options.enabled,
      entries: updateResult.entries,
      totalTokens: updateResult.totalTokens,
      withinBudget: updateResult.withinBudget,
      updateResult
    }
  }

  /**
   * Build template variable
   */
  private buildTemplateVariable(lorebookContext: LorebookContext): Record<string, unknown> {
    return {
      enabled: lorebookContext.enabled,
      entryCount: lorebookContext.entries.length,
      totalTokens: lorebookContext.totalTokens,
      withinBudget: lorebookContext.withinBudget,
      entries: lorebookContext.entries.map(e => ({
        name: e.entry.name,
        content: e.entry.content,
        comment: e.entry.comment,
        score: e.score,
        tokens: e.tokens,
        position: e.position,
        decorators: Object.fromEntries(e.decorators || [])
      })),
      metadata: lorebookContext.updateResult?.metadata
    }
  }

  /**
   * Render entries for template output
   */
  private renderEntries(entries: MatchingResult[]): string {
    return entries.map(e => e.entry.content).join('\n\n')
  }

  /**
   * Get lorebook statistics
   */
  getStats(): {
    lastUpdate?: {
      entryCount: number
      totalTokens: number
      withinBudget: boolean
    }
    options: Required<LorebookIntegrationOptions>
  } {
    return {
      lastUpdate: this.lastUpdate ? {
        entryCount: this.lastUpdate.entries.length,
        totalTokens: this.lastUpdate.totalTokens,
        withinBudget: this.lastUpdate.withinBudget
      } : undefined,
      options: this.options
    }
  }

  /**
   * Update options
   */
  updateOptions(options: Partial<LorebookIntegrationOptions>): void {
    this.options = { ...this.options, ...options }
    logger.debug({ options: this.options }, 'Updated lorebook integration options')
  }

  /**
   * Get options
   */
  getOptions(): Required<LorebookIntegrationOptions> {
    return { ...this.options }
  }

  /**
   * Clear cached lorebook update
   */
  clearCache(): void {
    this.lastUpdate = undefined
    this.lastContext = undefined
    logger.debug('Cleared lorebook cache')
  }
}

/**
 * Create lorebook template integration
 */
export function createLorebookTemplateIntegration(
  updater?: LorebookUpdater,
  options?: LorebookIntegrationOptions
): LorebookTemplateIntegration {
  return new LorebookTemplateIntegration(updater, options)
}

/**
 * Update lorebook for template (convenience function)
 */
export async function updateLorebookForTemplate(
  characterBook: LorebookEntry[],
  chatHistory: ChatMessage[],
  currentMessage: string,
  turnCount: number,
  options?: LorebookIntegrationOptions
): Promise<LorebookContext> {
  const integration = createLorebookTemplateIntegration(undefined, options)
  return integration.updateLorebook(characterBook, chatHistory, currentMessage, turnCount)
}
