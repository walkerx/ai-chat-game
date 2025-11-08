/**
 * CBS (Curly Braced Syntaxes) Extension
 *
 * Implementation of CCV3's special template syntax features:
 * - {{char}} and {{user}} nickname placeholders
 * - {{random}} function for comma-separated values
 * - {{pick}} function for deterministic random selection
 * - {{roll}} function for dice rolls
 * - {{// comment}} and {{comment:}} syntax
 * - {{hidden_key}} and {{reverse}} functions
 */

import type {
  CBSExtension,
  CBSContext,
  CBSRenderResult,
  CBSFunctionHandler,
  CBSErrorCode,
  CBSExtensionConfig
} from '../types/cbs'
import { CBSSyntaxError, TemplateRenderError } from '../types/errors'
import pino from 'pino'

const logger = pino({ name: 'ccv3-cbs-extension' })

// ============================================================================
// CBS Extension Implementation
// ============================================================================

/**
 * CCV3 CBS Extension
 *
 * Provides CCV3-specific template functions through Nunjucks
 */
export class CCV3CBSExtension implements CBSExtension {
  private config: Required<CBSExtensionConfig>
  private customFunctions: Map<string, CBSFunctionHandler> = new Map()

  constructor(config: CBSExtensionConfig = {}) {
    this.config = {
      enabledFunctions: [
        'char',
        'user',
        'random',
        'pick',
        'roll',
        'comment',
        'hidden_key',
        'reverse'
      ],
      randomSeed: Date.now(),
      maxRecursionDepth: 5,
      enableCaching: true,
      ...config
    }

    // Register built-in functions
    this.registerBuiltInFunctions()
  }

  /**
   * Render a template string with CBS functions applied
   */
  async render(template: string, context: CBSContext): Promise<CBSRenderResult> {
    const startTime = Date.now()

    try {
      logger.debug(
        { templateLength: template.length, turnCount: context.turnCount },
        'Starting CBS render'
      )

      // Check if template contains CBS functions
      if (!this.hasCBSFunctions(template)) {
        return {
          success: true,
          output: template
        }
      }

      // Process the template
      let result = await this.processTemplate(template, context, 0)

      logger.debug(
        { renderTime: Date.now() - startTime },
        'CBS render complete'
      )

      return {
        success: true,
        output: result
      }
    } catch (error) {
      const err = error as Error
      logger.error({ error: err.message }, 'CBS render failed')

      return {
        success: false,
        output: '',
        errors: [
          {
            code: 'CBS_RENDER_ERROR',
            message: err.message,
            position: 0
          }
        ]
      }
    }
  }

  /**
   * Check if a template contains CBS functions
   */
  hasCBSFunctions(template: string): boolean {
    // Check for CBS function patterns
    const patterns = [
      /\{\{char\}\}/, // {{char}}
      /\{\{user\}\}/, // {{user}}
      /\{\{random:/, // {{random:...}}
      /\{\{pick:/, // {{pick:...}}
      /\{\{roll:/, // {{roll:...}}
      /\{\{comment:/, // {{comment:...}}
      /\{\{\/\//, // {{// comment}}
      /\{\{hidden_key:/, // {{hidden_key:...}}
      /\{\{reverse:/ // {{reverse:...}}
    ]

    return patterns.some(pattern => pattern.test(template))
  }

  /**
   * Extract CBS function calls from a template
   */
  extractFunctions(template: string): Array<{
    name: string
    args: string[]
    position: number
  }> {
    const functions: Array<{ name: string; args: string[]; position: number }> = []
    const pattern = /\{\{(\w+)(?::([^}]+))?\}\}/g
    let match

    while ((match = pattern.exec(template)) !== null) {
      const [, name, argsString] = match
      const args = argsString ? this.parseArguments(argsString) : []
      functions.push({
        name,
        args,
        position: match.index
      })
    }

    return functions
  }

  /**
   * Register a custom CBS function
   */
  registerFunction(
    name: string,
    handler: CBSFunctionHandler
  ): void {
    this.customFunctions.set(name, handler)
    logger.debug({ functionName: name }, 'Registered custom CBS function')
  }

  // ============================================================================
  // Private Methods
  // ============================================================================

  /**
   * Process template recursively
   */
  private async processTemplate(
    template: string,
    context: CBSContext,
    depth: number
  ): Promise<string> {
    if (depth > this.config.maxRecursionDepth) {
      throw new CBSSyntaxError(
        'Maximum recursion depth exceeded',
        template,
        0,
        { depth }
      )
    }

    let result = template

    // Process each CBS function
    for (const [name, handler] of this.getFunctionHandlers()) {
      result = await this.processFunction(name, handler, result, context, depth)
    }

    // Check if more processing is needed
    if (this.hasCBSFunctions(result) && depth < this.config.maxRecursionDepth) {
      return this.processTemplate(result, context, depth + 1)
    }

    return result
  }

  /**
   * Process a specific CBS function
   */
  private async processFunction(
    name: string,
    handler: CBSFunctionHandler,
    template: string,
    context: CBSContext,
    depth: number
  ): Promise<string> {
    const pattern = this.getFunctionPattern(name)
    let result = template
    let match

    while ((match = pattern.exec(template)) !== null) {
      const [, fullMatch, argsString] = match
      const args = this.parseArguments(argsString || '')

      try {
        const output = await handler(args, context)
        result = result.replace(fullMatch, output)
      } catch (error) {
        const err = error as Error
        logger.warn(
          { functionName: name, args, error: err.message },
          'CBS function error'
        )
        // Replace with empty string on error
        result = result.replace(fullMatch, '')
      }
    }

    return result
  }

  /**
   * Get regex pattern for a function
   */
  private getFunctionPattern(name: string): RegExp {
    switch (name) {
      case 'char':
        return /\{\{char\}\}/g
      case 'user':
        return /\{\{user\}\}/g
      case 'random':
        return /\{\{random:([^}]+)\}\}/g
      case 'pick':
        return /\{\{pick:([^}]+)\}\}/g
      case 'roll':
        return /\{\{roll(?::([^}]+?))?\}\}/g
      case 'comment':
        return /\{\{comment:([^}]+)\}\}/g
      case 'hidden_key':
        return /\{\{hidden_key:([^}]+)\}\}/g
      case 'reverse':
        return /\{\{reverse:([^}]+)\}\}/g
      default:
        // Custom function pattern
        return new RegExp(`\\{\\{${name}:([^}]+)\\}\\}`, 'g')
    }
  }

  /**
   * Process nested CBS functions in a string
   */
  private async processNestedCBS(
    input: string,
    context: CBSContext,
    depth: number = 0,
    excludeName?: string
  ): Promise<string> {
    if (depth > this.config.maxRecursionDepth) {
      return input
    }

    logger.debug(
      { input, depth, excludeName },
      'processNestedCBS: starting'
    )

    let result = input

    // Process each function that might appear in arguments
    for (const [name, handler] of this.getFunctionHandlers()) {
      // Skip excluded function to prevent recursion
      if (excludeName && name === excludeName) {
        continue
      }

      const pattern = this.getFunctionPattern(name)
      let match

      while ((match = pattern.exec(result)) !== null) {
        const [, fullMatch, argsString] = match
        const args = this.parseArguments(argsString || '')

        logger.debug(
          { name, fullMatch, argsString, args },
          'processNestedCBS: found function'
        )

        try {
          const output = await handler(args, context)
          logger.debug(
            { name, output },
            'processNestedCBS: function output'
          )
          result = result.replace(fullMatch, output)
        } catch (error) {
          // On error, leave as is
        }
      }
    }

    // If more CBS functions remain, recurse
    if (this.hasCBSFunctions(result) && depth < this.config.maxRecursionDepth) {
      return this.processNestedCBS(result, context, depth + 1, excludeName)
    }

    logger.debug(
      { result },
      'processNestedCBS: final result'
    )

    return result
  }

  /**
   * Parse function arguments
   */
  private parseArguments(argsString: string): string[] {
    if (!argsString.trim()) {
      return []
    }

    // Split by comma, but respect quoted strings
    const args: string[] = []
    let current = ''
    let inQuotes = false
    let quoteChar = ''

    for (let i = 0; i < argsString.length; i++) {
      const char = argsString[i]

      if (!inQuotes && (char === '"' || char === "'")) {
        inQuotes = true
        quoteChar = char
        current += char
      } else if (inQuotes && char === quoteChar) {
        inQuotes = false
        current += char
      } else if (!inQuotes && char === ',') {
        args.push(current.trim())
        current = ''
      } else {
        current += char
      }
    }

    if (current.trim()) {
      args.push(current.trim())
    }

    // Remove quotes from quoted arguments
    return args.map(arg => {
      if ((arg.startsWith('"') && arg.endsWith('"')) ||
          (arg.startsWith("'") && arg.endsWith("'"))) {
        return arg.slice(1, -1)
      }
      return arg
    })
  }

  /**
   * Get all function handlers
   */
  private getFunctionHandlers(): Array<[string, CBSFunctionHandler]> {
    const handlers: Array<[string, CBSFunctionHandler]> = [
      ['char', this.handleChar.bind(this)],
      ['user', this.handleUser.bind(this)],
      ['random', this.handleRandom.bind(this)],
      ['pick', this.handlePick.bind(this)],
      ['roll', this.handleRoll.bind(this)],
      ['comment', this.handleComment.bind(this)],
      ['hidden_key', this.handleHiddenKey.bind(this)],
      ['reverse', this.handleReverse.bind(this)],
      ['//', this.handleCommentBlock.bind(this)]
    ]

    // Add custom functions
    for (const [name, handler] of this.customFunctions) {
      handlers.push([name, handler])
    }

    return handlers
  }

  /**
   * Register built-in function handlers
   */
  private registerBuiltInFunctions(): void {
    // Built-in functions are registered in getFunctionHandlers
    logger.debug('Registered built-in CBS functions')
  }

  // ============================================================================
  // Function Handlers
  // ============================================================================

  /**
   * Handle {{char}} placeholder
   */
  private handleChar(args: string[], context: CBSContext): string {
    return context.character.data.name || ''
  }

  /**
   * Handle {{user}} placeholder
   */
  private handleUser(args: string[], context: CBSContext): string {
    return context.user.name || ''
  }

  /**
   * Handle {{random:a,b,c}} function
   */
  private handleRandom(args: string[], context: CBSContext): string {
    if (args.length === 0) {
      return ''
    }

    // Use first arg as comma-separated list, or use all args
    const values = args.length === 1 && args[0].includes(',')
      ? args[0].split(',').map(s => s.trim())
      : args

    if (values.length === 0) {
      return ''
    }

    const index = Math.floor(Math.random() * values.length)
    return values[index]
  }

  /**
   * Handle {{pick:a,b,c}} function (deterministic)
   */
  private async handlePick(args: string[], context: CBSContext): Promise<string> {
    if (args.length === 0) {
      return ''
    }

    // Recursively process CBS functions in arguments (excluding 'pick' to avoid recursion)
    const processedArgs = await Promise.all(
      args.map(arg => this.processNestedCBS(arg, context, 0, 'pick'))
    )

    logger.debug(
      { args, processedArgs },
      'handlePick: processing arguments'
    )

    // Use first arg as comma-separated list, or use all args
    const values = processedArgs.length === 1 && processedArgs[0].includes(',')
      ? processedArgs[0].split(',').map(s => s.trim())
      : processedArgs

    logger.debug(
      { values },
      'handlePick: values for selection'
    )

    if (values.length === 0) {
      return ''
    }

    // Deterministic selection based on turn count and seed
    const seed = this.config.randomSeed + context.turnCount
    const index = Math.abs(this.seededRandom(seed)) % values.length
    const selected = values[index]

    logger.debug(
      { index, selected },
      'handlePick: selected value'
    )

    return selected
  }

  /**
   * Handle {{roll}} function
   */
  private handleRoll(args: string[], context: CBSContext): string {
    let count = 1
    let sides = 6

    if (args.length > 0) {
      const arg = args[0]

      // Handle dN notation (e.g., d20, 2d6)
      const dMatch = arg.match(/^(\d*)d(\d+)$/i)
      if (dMatch) {
        count = dMatch[1] ? parseInt(dMatch[1], 10) : 1
        sides = parseInt(dMatch[2], 10)
      } else {
        // Just a number, roll 1-N
        const n = parseInt(arg, 10)
        if (!isNaN(n) && n > 0) {
          sides = n
        }
      }
    }

    // Roll the dice
    const rolls: number[] = []
    for (let i = 0; i < count; i++) {
      const seed = this.config.randomSeed + context.turnCount + i
      rolls.push(this.seededRandom(seed) % sides + 1)
    }

    return count === 1 ? rolls[0].toString() : rolls.join(',')
  }

  /**
   * Handle {{comment: text}} syntax
   */
  private handleComment(args: string[], context: CBSContext): string {
    // Comments produce no output
    return ''
  }

  /**
   * Handle {{// comment}} syntax
   */
  private handleCommentBlock(args: string[], context: CBSContext): string {
    // Comments produce no output
    return ''
  }

  /**
   * Handle {{hidden_key}} function
   */
  private handleHiddenKey(args: string[], context: CBSContext): string {
    if (args.length === 0) {
      return '[hidden]'
    }

    // Return a hashed or masked version of the key
    // For security, we don't expose the actual key
    const key = args[0]
    const hash = this.simpleHash(key)
    return `[key:${hash}]`
  }

  /**
   * Handle {{reverse}} function
   */
  private handleReverse(args: string[], context: CBSContext): string {
    if (args.length === 0) {
      return ''
    }

    // Handle nested CBS functions
    let text = args[0]

    // Process nested functions (simple case)
    if (text.includes('{{char}}')) {
      text = text.replace(/\{\{char\}\}/g, context.character.data.name || '')
    }
    if (text.includes('{{user}}')) {
      text = text.replace(/\{\{user\}\}/g, context.user.name || '')
    }

    return text.split('').reverse().join('')
  }

  // ============================================================================
  // Utility Methods
  // ============================================================================

  /**
   * Simple seeded random number generator
   */
  private seededRandom(seed: number): number {
    // LCG (Linear Congruential Generator)
    const a = 1664525
    const c = 1013904223
    const m = 2 ** 32
    seed = (a * seed + c) % m
    return seed
  }

  /**
   * Simple hash function
   */
  private simpleHash(str: string): string {
    let hash = 0
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i)
      hash = ((hash << 5) - hash) + char
      hash = hash & hash // Convert to 32-bit integer
    }
    return Math.abs(hash).toString(16)
  }
}

// ============================================================================
// Additional Function Handlers
// ============================================================================

/**
 * Handle {{<character_name>}} syntax
 */
export function handleAngleBracketSyntax(
  template: string,
  context: CBSContext
): string {
  // Pattern: {{<name>}}
  const pattern = /\{\{<([^>]+)>\}\}/g

  return template.replace(pattern, (match, characterName) => {
    // Use the character name as provided
    return characterName
  })
}

/**
 * Handle {{<bot>}} syntax
 */
export function handleBotSyntax(
  template: string,
  context: CBSContext
): string {
  // Pattern: {{<bot>}}
  const pattern = /\{\{<bot>\}\}/g

  return template.replace(pattern, (match) => {
    return context.character.data.name || ''
  })
}
