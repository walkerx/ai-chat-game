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
      cacheKey: '' as string,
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

      // Preprocess template (handle angle bracket syntax and CBS functions)
      const preprocessedTemplate = this.preprocessTemplate(template, context)

      // Build Nunjucks context
      const nunjucksContext = this.buildNunjucksContext(context, renderOptions)

      // Add CBS markers to context as variables so Nunjucks preserves them
      const cbsMarkersMap = (context as any).__cbsMarkersMap
      if (cbsMarkersMap) {
        for (const markerName of Object.keys(cbsMarkersMap)) {
          nunjucksContext[markerName] = markerName
        }
      }

      // Get or compile template
      const cacheKey = this.getCacheKey(preprocessedTemplate, renderOptions)
      let compiledTemplate = this.cache.get(cacheKey)

      if (!compiledTemplate) {
        logger.debug({ cacheKey }, 'Compiling template')
        compiledTemplate = nunjucks.compile(preprocessedTemplate)
        this.cache.set(cacheKey, compiledTemplate, preprocessedTemplate.length)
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
      const err = error as Error
      const renderTime = Date.now() - startTime

      logger.error(
        { error: err.message, renderTime },
        'Template render failed'
      )

      if (error instanceof TemplateRenderError) {
        throw error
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
  addFilter(name: string, filter: (...args: any[]) => any): void {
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
        const compiled = (this.nunjucks as any).compile(content)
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
   * Preprocess template to handle CBS syntax and angle bracket syntax before Nunjucks compilation
   * Converts {{<bot>}} to {{char}}, {{<user>}} to {{user}}, {{<name>}} to {{name}}, and CBS functions to special markers
   */
  private preprocessTemplate(template: string, context: TemplateRenderContext): string {
    console.log('[PREPROCESS] Starting with template:', template)

    // First, handle angle bracket syntax
    // Handle {{<bot>}} - replace with character name variable
    let processed = template.replace(/{{<\s*bot\s*>}}/g, '{{char}}')

    // Handle {{<user>}} - replace with user name variable
    processed = processed.replace(/{{<\s*user\s*>}}/g, '{{user}}')

    // Handle {{<character_name>}} - extract the name and use it directly
    processed = processed.replace(/{{<\s*([a-zA-Z0-9_\- ]+)\s*>}}/g, (_match, name) => {
      const characterName = context.character.data.name || ''
      const extractedName = name.trim()
      // Check if extracted name matches or is part of the character name (case-insensitive)
      if (characterName.toLowerCase().includes(extractedName.toLowerCase()) ||
          extractedName.toLowerCase().includes(characterName.toLowerCase())) {
        return '{{char}}'
      }
      return extractedName
    })

    console.log('[PREPROCESS] After angle bracket processing:', processed)

    // Store CBS function calls in context for later processing
    const cbsMarkers: Array<{ marker: string; original: string; args: string }> = []

    // Replace CBS functions with Nunjucks-compatible markers
    // Parse CBS functions recursively to handle nesting
    const cbsMarkersMap: Record<string, string> = {}
    console.log('[PREPROCESS] Calling extractAndReplaceCBSFunctions...')
    processed = this.extractAndReplaceCBSFunctions(processed, cbsMarkers, cbsMarkersMap)
    console.log('[PREPROCESS] After CBS extraction:', processed)

    // Store markers in context for later retrieval
    ;(context as any).__cbsMarkers = cbsMarkers
    ;(context as any).__cbsMarkersMap = cbsMarkersMap

    console.log('[PREPROCESS] Final processed template:', processed)
    return processed
  }

  /**
   * Extract and replace CBS functions with markers, handling nesting
   */
  private extractAndReplaceCBSFunctions(
    template: string,
    cbsMarkers: Array<{ marker: string; original: string; args: string }>,
    cbsMarkersMap: Record<string, string>
  ): string {
    let result = template
    let pos = 0

    console.log('[CBS-EXTRACT] Starting:', template)
    logger.debug({ template, pos }, 'extractAndReplaceCBSFunctions: starting')

    while (pos < result.length) {
      // Look for CBS function patterns
      const start = result.indexOf('{{', pos)
      if (start === -1) break

      // Check if it's a CBS function by looking for random:, pick:, or roll:
      const afterBrace = result.indexOf(':', start + 2)
      const nextBrace = result.indexOf('}}', start + 2)

      console.log('[CBS-EXTRACT] Checking position:', { start, afterBrace, nextBrace, pos })
      logger.debug({ start, afterBrace, nextBrace, pos }, 'extractAndReplaceCBSFunctions: checking position')

      if (afterBrace !== -1 && nextBrace !== -1 && afterBrace < nextBrace) {
        // Extract the function name - match all supported CBS functions that use colon syntax
        const funcNameMatch = result.substring(start + 2, afterBrace).trim().match(/^(random|pick|roll|comment|hidden_key|reverse)$/i)

        console.log('[CBS-EXTRACT] Function name match:', { funcNameMatch, funcName: funcNameMatch?.[1] })
        logger.debug({ funcNameMatch, funcName: funcNameMatch?.[1] }, 'extractAndReplaceCBSFunctions: function name match')

        if (funcNameMatch) {
          // Found a CBS function! Now find its matching closing brace
          const funcName = funcNameMatch[1].toLowerCase()
          let braceCount = 1
          let contentStart = afterBrace + 1
          let i = contentStart
          let argsString = ''
          let fullMatch = ''

          console.log('[CBS-EXTRACT] Processing CBS function:', funcName)
          logger.debug({ funcName, template: result.substring(start, start + 30) }, 'extractAndReplaceCBSFunctions: processing CBS function')

          // Count braces to find the matching }}
          while (i < result.length && braceCount > 0) {
            if (result[i] === '{' && i + 1 < result.length && result[i + 1] === '{') {
              braceCount++
              i += 2 // Skip both braces
            } else if (result[i] === '}' && i + 1 < result.length && result[i + 1] === '}') {
              braceCount--
              if (braceCount === 0) {
                // Found the end!
                i += 2 // Move past both closing braces
                fullMatch = result.substring(start, i)
                argsString = result.substring(contentStart, i - 2).trim()
                console.log('[CBS-EXTRACT] Found complete function:', { fullMatch, argsString, resultLength: result.length })
                logger.debug({ fullMatch, argsString, resultLength: result.length }, 'extractAndReplaceCBSFunctions: found complete function')
                break
              }
              i += 2 // Move past both braces
            } else {
              i++ // Move to next character
            }
          }

          if (braceCount === 0) {
            // Recursively process nested CBS functions in args first
            console.log('[CBS-EXTRACT] Recursing on args:', argsString)
            logger.debug({ argsString }, 'extractAndReplaceCBSFunctions: recursing on args')
            const processedArgs = this.extractAndReplaceCBSFunctions(argsString, cbsMarkers, cbsMarkersMap)

            // Create marker and store in array
            const marker = `__CBS_${funcName.toUpperCase()}_${cbsMarkers.length}__`
            const actualArgs = processedArgs !== argsString ? processedArgs : argsString
            console.log('[CBS-EXTRACT] Creating marker:', { marker, actualArgs })
            logger.debug({ marker, actualArgs }, 'extractAndReplaceCBSFunctions: creating marker')

            cbsMarkers.push({ marker, original: fullMatch, args: actualArgs })
            cbsMarkersMap[marker] = '' // Initialize marker variable

            // Replace in result
            console.log('[CBS-EXTRACT] Before replace:', { resultLength: result.length, result, fullMatch, marker })
            result = result.replace(fullMatch, marker)
            console.log('[CBS-EXTRACT] After replace:', { resultLength: result.length, result, markerCount: cbsMarkers.length + 1 })
            logger.debug({ result }, 'extractAndReplaceCBSFunctions: replaced in result')

            // Reset pos to 0 to re-scan from beginning for outer functions
            // This ensures we find functions that contain the one we just processed
            pos = 0
            continue
          }
        }
      }

      // Not a CBS function or couldn't parse, move forward past the {{
      pos = start + 4
    }

    console.log('[CBS-EXTRACT] Complete:', { result, markerCount: cbsMarkers.length })
    logger.debug({ result, markerCount: cbsMarkers.length }, 'extractAndReplaceCBSFunctions: complete')
    return result
  }

  /**
   * Build Nunjucks context from template render context
   */
  private buildNunjucksContext(
    context: TemplateRenderContext,
    options: Required<RenderOptions>
  ): Record<string, unknown> {
    const nunjucksContext: Record<string, unknown> = {}

    // Add character data
    const characterName = context.character.data.name || ''
    nunjucksContext['name'] = characterName
    nunjucksContext['char'] = characterName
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
    const userName = context.chat.user.name || ''
    const userObj = {
      name: context.chat.user.name || '',
      description: context.chat.user.description || '',
      persona: context.chat.user.persona || ''
    }
    nunjucksContext['user'] = userName  // String for {{user}}
    nunjucksContext['user_name'] = userName
    nunjucksContext['userObj'] = userObj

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

    // Process CBS markers if they exist
    let processedOutput = output
    const cbsMarkers = (context as any).__cbsMarkers

    if (cbsMarkers && Array.isArray(cbsMarkers)) {
      // First, process all markers to get their replacements
      const replacements: Record<string, string> = {}

      for (const markerInfo of cbsMarkers) {
        const { marker, args } = markerInfo
        let processedArgs = args

        // Recursively replace any markers in the args
        for (const [nestedMarker, nestedReplacement] of Object.entries(replacements)) {
          if (processedArgs.includes(nestedMarker)) {
            processedArgs = processedArgs.split(nestedMarker).join(nestedReplacement)
          }
        }

        // Try to resolve Nunjucks variables in the args
        // Check if args contain {{...}} patterns
        const nunjucksVarPattern = /{{([^}]+)}}/g
        if (nunjucksVarPattern.test(processedArgs)) {
          try {
            // Compile and render the args to resolve variables
            const tempTemplate = nunjucks.compile(processedArgs)
            const nunjucksContext: Record<string, unknown> = {
              char: cbsContext.character.data.name || '',
              user: cbsContext.user.name || '',
              name: cbsContext.character.data.name || '',
              ...cbsContext.variables
            }
            processedArgs = tempTemplate.render(nunjucksContext)
          } catch (error) {
            // If rendering fails, use args as-is
            logger.debug({ error }, 'Failed to resolve Nunjucks variables in CBS args')
          }
        }

        let replacement = ''

        // Execute the appropriate CBS function with processed args
        if (marker.includes('RANDOM')) {
          const values = processedArgs.split(',').map((v: string) => v.trim()).filter((v: string) => v.length > 0)
          replacement = values[Math.floor(Math.random() * values.length)] || ''
        } else if (marker.includes('PICK')) {
          const values = processedArgs.split(',').map((v: string) => v.trim()).filter((v: string) => v.length > 0)
          const index = cbsContext.turnCount % values.length
          replacement = values[index] || ''
        } else if (marker.includes('ROLL')) {
          // Parse dice notation (e.g., "1d20", "3d6", "d6")
          const match = processedArgs.match(/^(\d*)d(\d+)$/i)
          if (match) {
            const numDice = parseInt(match[1] || '1', 10)
            const numSides = parseInt(match[2], 10)
            let total = 0
            for (let i = 0; i < numDice; i++) {
              total += Math.floor(Math.random() * numSides) + 1
            }
            replacement = total.toString()
          } else {
            // Handle simple number (just roll that many sides)
            const numSides = parseInt(processedArgs, 10)
            if (numSides > 0) {
              replacement = (Math.floor(Math.random() * numSides) + 1).toString()
            }
          }
        }

        // Store the replacement
        replacements[marker] = replacement
      }

      // Now apply all replacements
      for (const [marker, replacement] of Object.entries(replacements)) {
        processedOutput = processedOutput.split(marker).join(replacement)
      }
    }

    // Apply CBS extension for other CBS syntax
    const result = await this.cbsExtension.render(processedOutput, cbsContext)

    if (!result.success) {
      throw new TemplateRenderError(
        'CBS extension failed',
        processedOutput,
        { code: 'CBS_ERROR', details: { errors: result.errors } }
      )
    }

    // Apply angle bracket syntax (for any remaining angle bracket syntax)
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
