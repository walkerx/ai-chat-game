/**
 * Lorebook Decorator Parser
 * 
 * Parses CCV3 decorators from lorebook entry content.
 * Supports all CCV3 decorator types: @@depth, @@instruct_depth, @@activate_after,
 * @@position, @@is_greeting, @@last_activate, @@display_depth, @@order,
 * @@always_display, @@constant, @@force_insert, @@percent
 */

import pino from 'pino'
import {
  LorebookDecorator,
  DecoratorMap,
  DecoratorParser,
  DecoratorExtractionResult,
  DecoratorParseError,
  ParseError,
  ParseWarning,
  SupportedDecorator,
  SUPPORTED_DECORATORS
} from './types'

// Configure logger
const logger = pino({
  name: 'ccv3-decorator-parser',
  level: process.env.LOG_LEVEL || 'info'
})

/**
 * Decorator validation rules
 */
const DECORATOR_RULES: Record<SupportedDecorator, {
  type: 'number' | 'boolean' | 'string' | 'array'
  required?: boolean
  min?: number
  max?: number
  allowedValues?: (string | number | boolean)[]
}> = {
  depth: { type: 'number', min: 0, max: 100 },
  instruct_depth: { type: 'number', min: 0, max: 100 },
  activate_after: { type: 'number', min: 0, max: 10000 },
  position: { type: 'string', allowedValues: ['before_char', 'after_char'] },
  is_greeting: { type: 'boolean' },
  last_activate: { type: 'number', min: 0, max: 10000 },
  display_depth: { type: 'number', min: 0, max: 100 },
  order: { type: 'number', min: 0, max: 10000 },
  always_display: { type: 'boolean' },
  constant: { type: 'boolean' },
  force_insert: { type: 'number', min: 0, max: 100 },
  percent: { type: 'number', min: 0, max: 100 }
}

/**
 * Implementation of DecoratorParser
 */
export class CCV3DecoratorParser implements DecoratorParser {
  /**
   * Parse decorators from lorebook entry content
   */
  async parse(content: string): Promise<DecoratorMap> {
    const result = this.extractWithDetails(content)

    if (result.errors.length > 0) {
      logger.warn(
        { errors: result.errors },
        'Decorator parsing completed with errors'
      )
    }

    return result.decorators
  }

  /**
   * Validate a decorator against CCV3 rules
   */
  async validateDecorator(decorator: LorebookDecorator): Promise<boolean> {
    const { name, value } = decorator

    // Check if decorator name is supported
    if (!this.isValidDecorator(name)) {
      logger.warn(
        { decoratorName: name },
        'Invalid decorator name'
      )
      return false
    }

    const rule = DECORATOR_RULES[name as SupportedDecorator]
    if (!rule) {
      logger.warn(
        { decoratorName: name },
        'No validation rule found for decorator'
      )
      return false
    }

    // Check if value is required
    if (rule.required && (value === undefined || value === null)) {
      logger.warn(
        { decoratorName: name, rule },
        'Required decorator value missing'
      )
      return false
    }

    // Validate type
    if (!this.validateType(value, rule.type)) {
      logger.warn(
        { decoratorName: name, value, expectedType: rule.type },
        'Decorator value type mismatch'
      )
      return false
    }

    // Validate numeric range
    if (rule.type === 'number' && typeof value === 'number') {
      if (rule.min !== undefined && value < rule.min) {
        logger.warn(
          { decoratorName: name, value, min: rule.min },
          'Decorator value below minimum'
        )
        return false
      }
      if (rule.max !== undefined && value > rule.max) {
        logger.warn(
          { decoratorName: name, value, max: rule.max },
          'Decorator value above maximum'
        )
        return false
      }
    }

    // Validate allowed values
    if (rule.allowedValues && value !== undefined) {
      const isAllowed = rule.allowedValues.some(allowed =>
        allowed === value || (Array.isArray(value) && allowed === value[0])
      )
      if (!isAllowed) {
        logger.warn(
          { decoratorName: name, value, allowedValues: rule.allowedValues },
          'Decorator value not in allowed values'
        )
        return false
      }
    }

    return true
  }

  /**
   * Extract decorators from text and return clean content
   */
  extractFromText(text: string): { content: string; decorators: DecoratorMap } {
    const result = this.extractWithDetails(text)
    return {
      content: result.cleanContent,
      decorators: result.decorators
    }
  }

  /**
   * Extract decorators from text with full details
   */
  extractWithDetails(text: string): DecoratorExtractionResult {
    const decorators: DecoratorMap = new Map()
    const errors: ParseError[] = []
    const warnings: ParseWarning[] = []
    const cleanLines: string[] = []

    try {
      // Split text into lines
      const lines = text.split('\n')
      let currentLineNumber = 0

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i]
        currentLineNumber = i + 1

        // Check for decorator pattern: @@decorator_name [value]
        const decoratorMatch = line.match(/^@@(\w+)(?:\?)?\s+(.+)?$/) ||
                               line.match(/^@@(\w+)(?:\?)?$/)

        if (decoratorMatch) {
          const [, decoratorName, decoratorValue] = decoratorMatch

          // Parse decorator value
          const parsedValue = decoratorValue !== undefined
            ? this.parseDecoratorValue(decoratorName, decoratorValue, currentLineNumber, warnings)
            : true

          if (parsedValue !== undefined) {
            const decorator: LorebookDecorator = {
              name: decoratorName,
              value: parsedValue,
              lineNumber: currentLineNumber
            }

            // Check for duplicate decorators
            if (decorators.has(decoratorName)) {
              warnings.push({
                code: 'DUPLICATE_DECORATOR',
                message: `Decorator "${decoratorName}" appears multiple times`,
                lineNumber: currentLineNumber
              })
              logger.warn(
                { decoratorName, lineNumber: currentLineNumber },
                'Duplicate decorator found'
              )
            }

            decorators.set(decoratorName, decorator)
          }

          // Don't add decorator lines to clean content
          continue
        }

        // Add non-decorator lines to clean content
        cleanLines.push(line)
      }

      // Validate all decorators
      for (const decorator of decorators.values()) {
        const isValid = this.validateSync(decorator)
        if (!isValid) {
          errors.push({
            code: 'INVALID_DECORATOR',
            message: `Decorator "${decorator.name}" is invalid`,
            field: decorator.name,
            lineNumber: decorator.lineNumber
          })
        }
      }

    } catch (error) {
      logger.error(
        { error: error instanceof Error ? error.message : error },
        'Error during decorator extraction'
      )
      errors.push({
        code: 'PARSE_ERROR',
        message: 'Failed to parse decorators',
        value: text
      })
    }

    const cleanContent = cleanLines.join('\n').trim()

    logger.debug(
      {
        decoratorCount: decorators.size,
        errorCount: errors.length,
        warningCount: warnings.length
      },
      'Decorator extraction completed'
    )

    return {
      cleanContent,
      decorators,
      errors,
      warnings
    }
  }

  /**
   * Get list of supported decorator names
   */
  getDecoratorNames(): string[] {
    return [...SUPPORTED_DECORATORS]
  }

  /**
   * Check if a decorator name is valid
   */
  isValidDecorator(name: string): name is SupportedDecorator {
    return SUPPORTED_DECORATORS.includes(name as SupportedDecorator)
  }

  /**
   * Synchronous validation (used internally)
   */
  private validateSync(decorator: LorebookDecorator): boolean {
    const { name, value } = decorator

    if (!this.isValidDecorator(name)) {
      return false
    }

    const rule = DECORATOR_RULES[name as SupportedDecorator]
    if (!rule) {
      return false
    }

    if (rule.required && (value === undefined || value === null)) {
      return false
    }

    if (!this.validateType(value, rule.type)) {
      return false
    }

    if (rule.type === 'number' && typeof value === 'number') {
      if (rule.min !== undefined && value < rule.min) return false
      if (rule.max !== undefined && value > rule.max) return false
    }

    if (rule.allowedValues && value !== undefined) {
      const isAllowed = rule.allowedValues.some(allowed =>
        allowed === value || (Array.isArray(value) && allowed === value[0])
      )
      if (!isAllowed) return false
    }

    return true
  }

  /**
   * Parse decorator value from string
   */
  private parseDecoratorValue(
    name: string,
    valueStr: string,
    lineNumber: number,
    warnings: ParseWarning[]
  ): string | number | boolean | undefined {
    if (!this.isValidDecorator(name)) {
      warnings.push({
        code: 'UNKNOWN_DECORATOR',
        message: `Unknown decorator "${name}"`,
        lineNumber
      })
      return undefined
    }

    const rule = DECORATOR_RULES[name as SupportedDecorator]

    // Handle different types
    switch (rule.type) {
      case 'number': {
        const num = Number(valueStr)
        if (isNaN(num)) {
          warnings.push({
            code: 'INVALID_NUMBER',
            message: `Decorator "${name}" expects a number, got "${valueStr}"`,
            lineNumber
          })
          return undefined
        }
        return num
      }

      case 'boolean': {
        const lower = valueStr.toLowerCase().trim()
        if (lower === 'true' || lower === '1' || lower === 'yes') return true
        if (lower === 'false' || lower === '0' || lower === 'no') return false
        
        warnings.push({
          code: 'INVALID_BOOLEAN',
          message: `Decorator "${name}" expects boolean (true/false), got "${valueStr}"`,
          lineNumber
        })
        return undefined
      }

      case 'string': {
        return valueStr.trim()
      }

      default:
        return valueStr.trim()
    }
  }

  /**
   * Validate type of a value
   */
  private validateType(value: unknown, expectedType: 'number' | 'boolean' | 'string' | 'array'): boolean {
    if (value === undefined || value === null) {
      return true // null/undefined is handled by required check
    }

    switch (expectedType) {
      case 'number':
        return typeof value === 'number' && !isNaN(value)
      case 'boolean':
        return typeof value === 'boolean'
      case 'string':
        return typeof value === 'string'
      case 'array':
        return Array.isArray(value)
      default:
        return false
    }
  }
}

/**
 * Create a decorator parser instance
 */
export function createDecoratorParser(): DecoratorParser {
  return new CCV3DecoratorParser()
}

/**
 * Parse decorators from lorebook entry content (convenience function)
 */
export async function parseDecorators(content: string): Promise<DecoratorMap> {
  const parser = createDecoratorParser()
  return parser.parse(content)
}

/**
 * Extract decorators and clean content (convenience function)
 */
export function extractDecorators(text: string): DecoratorExtractionResult {
  const parser = new CCV3DecoratorParser()
  return parser.extractWithDetails(text)
}

/**
 * Validate a decorator (convenience function)
 */
export async function validateDecorator(decorator: LorebookDecorator): Promise<boolean> {
  const parser = createDecoratorParser()
  return parser.validateDecorator(decorator)
}
