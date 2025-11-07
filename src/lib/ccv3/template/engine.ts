/**
 * Template Engine
 *
 * Main template engine for CCV3 that integrates:
 * - Nunjucks for template rendering
 * - CBS (Curly Braced Syntaxes) extension
 * - Custom filters
 * - Chat context injection
 * - Character card field mapping
 * - Template caching
 */

import nunjucks from 'nunjucks'
import type {
  TemplateEngine,
  RenderResult,
  TemplateRenderContext,
  RenderOptions
} from '../types/context'
import type { CBSExtension, CBSContext } from '../types/cbs'
import { CCV3CBSExtension, handleAngleBracketSyntax, handleBotSyntax } from './cbs-extension'
import { registerFilters } from './filters'
import { TemplateRenderError, TemplateCompilationError, MissingTemplateVariableError } from '../types/errors'
import pino from 'pino'

const logger = pino({ name: 'ccv3-template-engine' })

// ============================================================================
// Template Cache
// ============================================================================

interface CachedTemplate {
  compiled: any
  size: number
  lastAccess: number
  accessCount: number
}

/**
 * Simple LRU cache for compiled templates
 */
class TemplateCache {
  private cache: Map<string, CachedTemplate> = new Map()
  private maxSize: number
  private maxEntries: number

  constructor(maxSize: number = 1024 * 1024, maxEntries: number = 1000) {
    this.maxSize = maxSize
    this.maxEntries = maxEntries
  }

  get(key: string): any | undefined {
    const entry = this.cache.get(key)
    if (entry) {
      entry.lastAccess = Date.now()
      entry.accessCount++
      return entry.compiled
    }
    return undefined
  }

  set(key: string, compiled: any, size: number): void {
    // Remove oldest entries if cache is full
    while (this.cache.size >= this.maxEntries || this.getTotalSize() + size > this.maxSize) {
      this.evictOldest()
    }

    this.cache.set(key, {
      compiled,
      size,
      lastAccess: Date.now(),
      accessCount: 1
    })
  }

  clear(): void {
    this.cache.clear()
  }

  getStats(): { size: number; entries: number; hitRate: number } {
    let totalAccess = 0
    let hits = 0

    for (const entry of this.cache.values()) {
      totalAccess += entry.accessCount
      hits += entry.accessCount - 1
    }

    return {
      size: this.getTotalSize(),
      entries: this.cache.size,
      hitRate: totalAccess > 0 ? hits / totalAccess : 0
    }
  }

  private getTotalSize(): number {
    return Array.from(this.cache.values()).reduce((sum, entry) => sum + entry.size, 0)
  }

  private evictOldest(): void {
    let oldestKey: string | null = null
    let oldestTime = Infinity

    for (const [key, entry] of this.cache.entries()) {
      if (entry.lastAccess < oldestTime) {
        oldestTime = entry.lastAccess
        oldestKey = key
      }
    }

    if (oldestKey) {
      this.cache.delete(oldestKey)
    }
  }
}

// ============================================================================
// Template Engine Implementation
// ============================================================================

/**
 * CCV3 Template Engine
 *
 * Main engine for rendering templates with character card data,
 * chat context, and CBS extensions
 */
export class CCV3TemplateEngine implements TemplateEngine {
  private nunjucks: nunjucks.Environment
  private cbsExtension: CBSExtension
  private cache: TemplateCache
  private defaultOptions: Required<RenderOptions>

  constructor(options: {
    templateDirs?: string[]
    enableCaching?: boolean
    cacheSize?: number
    maxCacheEntries?: number
  } = {}) {
    // Initialize cache
    this.cache = new TemplateCache(
      options.cacheSize || 1024 * 1024,
      options.maxCacheEntries || 1000
    )

    // Set up Nunjucks environment
    this.nunjucks = new nunjucks.Environment(undefined, {
      autoescape: true,
      throwOnUndefined: false,
      trimBlocks: true,
      lstripBlocks: true
    })

    // Register custom filters
    registerFilters(this.nunjucks)

    // Initialize CBS extension
    this.cbsExtension = new CCV3CBSExtension({
      enableCaching: options.enableCaching !== false,
      maxRecursionDepth: 5
    })

    // Default options
    this.defaultOptions = {
      enableCBS: true,
      enableLorebook: true,
      includeMetadata: false,
      cacheKey: undefined,
      maxRenderTime: 5000,
      validateTemplate: true,
      variables: {},
      lorebookOptions: {
        tokenBudget: 2000,
        scanDepth: 10,
        includeConstant: true
      },
      logLevel: 'info'
    }

    logger.info('Template engine initialized')
  }

  /**
   * Render a template with the given context
   */
  async render(
    template: string,
    context: TemplateRenderContext,
    options: RenderOptions = {}
  ): Promise<RenderResult> {
    const startTime = Date.now()
    const renderOptions = { ...this.defaultOptions, ...options }

    logger.debug(
      {
        templateSize: template.length,
        turnCount: context.chat.turnCount,
        enableCBS: renderOptions.enableCBS
      },
      'Starting template render'
    )

    try {
      // Validate template if requested
      if (renderOptions.validateTemplate) {
        this.validateTemplate(template)
      }

      // Build Nunjucks context
      const nunjucksContext = this.buildNunjucksContext(context, renderOptions)

      // Get or compile template
      const cacheKey = this.getCacheKey(template, renderOptions)
      let compiledTemplate = this.cache.get(cacheKey)

      if (!compiledTemplate) {
        logger.debug({ cacheKey }, 'Compiling template')
        compiledTemplate = nunjucks.compile(template)
        this.cache.set(cacheKey, compiledTemplate, template.length)
      }

      // Render template
      let output: string
      try {
        output = compiledTemplate.render(nunjucksContext)
      } catch (error) {
        const err = error as Error
        throw new TemplateRenderError(
          err.message,
          template,
          { code: 'RENDER_ERROR', details: { originalError: err.message } }
        )
      }

      // Apply CBS extensions if enabled
      if (renderOptions.enableCBS) {
        output = await this.applyCBSExtensions(output, context)
      }

      const renderTime = Date.now() - startTime

      logger.debug(
        { renderTime, outputSize: output.length },
        'Template render complete'
      )

      return {
        success: true,
        output,
        metadata: renderOptions.includeMetadata ? {
          renderTime,
          templateSize: template.length,
          outputSize: output.length,
          cached: this.cache.get(cacheKey) !== undefined,
          cacheStatus: this.cache.get(cacheKey) ? 'hit' : 'miss',
          variablesAccessed: Object.keys(nunjucksContext).length,
          filtersApplied: 0 // TODO: Track filter usage
        } : undefined
      }
    } catch (error) {
      const err = error as TemplateRenderError
      const renderTime = Date.now() - startTime

      logger.error(
        { error: err.message, renderTime },
        'Template render failed'
      )

      if (err instanceof TemplateRenderError) {
        throw err
      }

      // Wrap other errors
      return {
        success: false,
        output: '',
        errors: [
          {
            code: 'TEMPLATE_RENDER_ERROR',
            message: err.message,
            context: { renderTime }
          }
        ]
      }
    }
  }

  /**
   * Compile a template without rendering
   */
  compile(template: string): any {
    return nunjucks.compile(template)
  }

  /**
   * Validate template syntax
   */
  validateTemplate(template: string): void {
    try {
      nunjucks.compile(template)
    } catch (error) {
      const err = error as Error
      throw new TemplateCompilationError(err.message, template, {
        originalError: err.message
      })
    }
  }

  /**
   * Add custom filter
   */
  addFilter(name: string, filter: Function): void {
    this.nunjucks.addFilter(name, filter)
    logger.debug({ filterName: name }, 'Added custom filter')
  }

  /**
   * Get cache statistics
   */
  getCacheStats() {
    return this.cache.getStats()
  }

  /**
   * Clear template cache
   */
  clearCache(): void {
    this.cache.clear()
    logger.info('Template cache cleared')
  }

  /**
   * Preload templates
   */
  async preloadTemplates(templates: Array<{ name: string; content: string }>): Promise<void> {
    logger.debug({ count: templates.length }, 'Preloading templates')

    for (const { name, content } of templates) {
      try {
        const compiled = this.nunjucks.compile(content)
        this.cache.set(name, compiled, content.length)
      } catch (error) {
        logger.warn(
          { templateName: name, error },
          'Failed to preload template'
        )
      }
    }

    logger.info('Template preloading complete')
  }

  // ============================================================================
  // Private Methods
  // ============================================================================

  /**
   * Build Nunjucks context from template render context
   */
  private buildNunjucksContext(
    context: TemplateRenderContext,
    options: Required<RenderOptions>
  ): Record<string, unknown> {
    const nunjucksContext: Record<string, unknown> = {}

    // Add character data
    nunjucksContext['name'] = context.character.data.name || ''
    nunjucksContext['description'] = context.character.data.description || ''
    nunjucksContext['personality'] = context.character.data.personality || ''
    nunjucksContext['scenario'] = context.character.data.scenario || ''
    nunjucksContext['first_mes'] = context.character.data.first_mes || ''
    nunjucksContext['mes_example'] = context.character.data.mes_example || ''
    nunjucksContext['alternate_greetings'] = context.character.data.alternate_greetings || []
    nunjucksContext['creator'] = context.character.data.creator || ''
    nunjucksContext['character_version'] = context.character.data.character_version || ''

    // Add extensions as flat object
    if (context.character.data.extensions) {
      for (const [key, value] of Object.entries(context.character.data.extensions)) {
        nunjucksContext[key] = value
      }
    }

    // Add user data
    nunjucksContext['user'] = {
      name: context.chat.user.name || '',
      description: context.chat.user.description || '',
      persona: context.chat.user.persona || ''
    }

    // Add chat context
    nunjucksContext['chat'] = {
      recentMessages: context.chat.recentMessages,
      turn_count: context.chat.turnCount,
      messageCount: context.chat.messageCount
    }

    // Add turn count
    nunjucksContext['turn_count'] = context.chat.turnCount

    // Add lorebook entries if enabled
    if (options.enableLorebook && context.chat.lorebookEntries) {
      nunjucksContext['lorebook'] = {
        entries: context.chat.lorebookEntries,
        activeEntries: context.chat.lorebookEntries.filter(e => !e.constant)
      }
    }

    // Add custom variables
    if (context.variables) {
      Object.assign(nunjucksContext, context.variables)
    }

    if (options.variables) {
      Object.assign(nunjucksContext, options.variables)
    }

    return nunjucksContext
  }

  /**
   * Apply CBS extensions to rendered output
   */
  private async applyCBSExtensions(
    output: string,
    context: TemplateRenderContext
  ): Promise<string> {
    // Convert to CBS context
    const cbsContext: CBSContext = {
      character: context.character,
      user: {
        name: context.chat.user.name || '',
        description: context.chat.user.description || ''
      },
      turnCount: context.chat.turnCount,
      variables: context.variables
    }

    // Apply CBS extension
    const result = await this.cbsExtension.render(output, cbsContext)

    if (!result.success) {
      throw new TemplateRenderError(
        'CBS extension failed',
        output,
        { code: 'CBS_ERROR', errors: result.errors }
      )
    }

    // Apply angle bracket syntax
    let finalOutput = handleAngleBracketSyntax(result.output, cbsContext)
    finalOutput = handleBotSyntax(finalOutput, cbsContext)

    return finalOutput
  }

  /**
   * Generate cache key for template
   */
  private getCacheKey(template: string, options: Required<RenderOptions>): string {
    if (options.cacheKey) {
      return options.cacheKey
    }

    // Simple hash of template content
    let hash = 0
    for (let i = 0; i < template.length; i++) {
      const char = template.charCodeAt(i)
      hash = ((hash << 5) - hash) + char
      hash = hash & hash
    }

    return `template_${Math.abs(hash)}`
  }
}
