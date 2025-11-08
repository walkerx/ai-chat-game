/**
 * Decorator Validation Module
 * 
 * Validates lorebook entry decorators against CCV3 specification.
 * Provides comprehensive validation for all CCV3 decorator types.
 */

import { LorebookDecorator, LorebookEntry } from '../lorebook/types'
import { DecoratorParseError } from '../lorebook/types'

/**
 * Validation result for a decorator
 */
export interface DecoratorValidationResult {
  valid: boolean
  decorator: LorebookDecorator
  errors: string[]
  warnings: string[]
}

/**
 * Validation result for all decorators in an entry
 */
export interface EntryDecoratorValidationResult {
  valid: boolean
  entry: LorebookEntry
  decoratorResults: Map<string, DecoratorValidationResult>
  globalErrors: string[]
  globalWarnings: string[]
}

/**
 * Comprehensive decorator validator
 */
export class CCV3DecoratorValidator {
  /**
   * Validate a single decorator
   */
  validateDecorator(decorator: LorebookDecorator): DecoratorValidationResult {
    const errors: string[] = []
    const warnings: string[] = []

    // Check decorator name
    if (!decorator.name || typeof decorator.name !== 'string') {
      errors.push('Decorator name is required and must be a string')
    } else {
      // Check if it's a known CCV3 decorator
      const knownDecorators = [
        'depth',
        'instruct_depth',
        'activate_after',
        'position',
        'is_greeting',
        'last_activate',
        'display_depth',
        'order',
        'always_display',
        'constant',
        'force_insert',
        'percent'
      ]

      if (!knownDecorators.includes(decorator.name)) {
        warnings.push(`Unknown decorator "${decorator.name}" - may be ignored`)
      }
    }

    // Validate value based on decorator type
    this.validateDecoratorValue(decorator, errors, warnings)

    // Validate line number if present
    if (decorator.lineNumber !== undefined) {
      if (typeof decorator.lineNumber !== 'number' || decorator.lineNumber < 1) {
        errors.push('Line number must be a positive integer')
      }
    }

    return {
      valid: errors.length === 0,
      decorator,
      errors,
      warnings
    }
  }

  /**
   * Validate all decorators in a lorebook entry
   */
  validateEntryDecorators(entry: LorebookEntry): EntryDecoratorValidationResult {
    const decoratorResults = new Map<string, DecoratorValidationResult>()
    const globalErrors: string[] = []
    const globalWarnings: string[] = []

    // Extract decorators from entry content
    const { decorators, errors, warnings } = this.extractDecoratorsFromEntry(entry)
    
    if (errors.length > 0) {
      globalErrors.push(...errors.map(e => e.message))
    }
    
    if (warnings.length > 0) {
      globalWarnings.push(...warnings.map(w => w.message))
    }

    // Validate each decorator
    for (const decorator of decorators.values()) {
      const result = this.validateDecorator(decorator)
      decoratorResults.set(decorator.name, result)
      
      if (!result.valid) {
        globalErrors.push(...result.errors)
      }
      
      if (result.warnings.length > 0) {
        globalWarnings.push(...result.warnings)
      }
    }

    return {
      valid: globalErrors.length === 0,
      entry,
      decoratorResults,
      globalErrors,
      globalWarnings
    }
  }

  /**
   * Validate decorator value based on type
   */
  private validateDecoratorValue(
    decorator: LorebookDecorator,
    errors: string[],
    warnings: string[]
  ): void {
    const { name, value } = decorator

    if (!name) {
      return // Name validation happens in validateDecorator
    }

    switch (name) {
      case 'depth':
      case 'instruct_depth':
      case 'activate_after':
      case 'last_activate':
      case 'display_depth':
      case 'order': {
        if (value === undefined) {
          errors.push(`Decorator "${name}" requires a numeric value`)
          return
        }
        if (typeof value !== 'number') {
          errors.push(`Decorator "${name}" must be a number`)
          return
        }
        if (value < 0) {
          errors.push(`Decorator "${name}" must be non-negative`)
          return
        }
        if (value > 10000) {
          warnings.push(`Decorator "${name}" value is very high (${value})`)
        }
        break
      }

      case 'position': {
        if (value === undefined) {
          errors.push(`Decorator "${name}" requires a value (before_char or after_char)`)
          return
        }
        if (typeof value !== 'string') {
          errors.push(`Decorator "${name}" must be a string`)
          return
        }
        if (value !== 'before_char' && value !== 'after_char') {
          errors.push(`Decorator "${name}" must be "before_char" or "after_char"`)
        }
        break
      }

      case 'is_greeting':
      case 'always_display':
      case 'constant': {
        if (value === undefined) {
          errors.push(`Decorator "${name}" requires a boolean value`)
          return
        }
        if (typeof value !== 'boolean') {
          errors.push(`Decorator "${name}" must be a boolean (true or false)`)
        }
        break
      }

      case 'force_insert':
      case 'percent': {
        if (value === undefined) {
          errors.push(`Decorator "${name}" requires a numeric value (0-100)`)
          return
        }
        if (typeof value !== 'number') {
          errors.push(`Decorator "${name}" must be a number`)
          return
        }
        if (value < 0 || value > 100) {
          errors.push(`Decorator "${name}" must be between 0 and 100`)
        }
        break
      }

      default: {
        // Unknown decorator - already handled with warning
        break
      }
    }
  }

  /**
   * Extract decorators from entry content
   */
  private extractDecoratorsFromEntry(
    entry: LorebookEntry
  ): {
    decorators: Map<string, LorebookDecorator>
    errors: Array<{ code: string; message: string }>
    warnings: Array<{ code: string; message: string }>
  } {
    // This is a simplified version - the actual extraction happens in decorators.ts
    // Here we just return an empty map since the decorators should have been
    // extracted when the entry was parsed
    return {
      decorators: entry._decorators || new Map(),
      errors: [],
      warnings: []
    }
  }

  /**
   * Get all valid decorator names
   */
  getValidDecoratorNames(): string[] {
    return [
      'depth',
      'instruct_depth',
      'activate_after',
      'position',
      'is_greeting',
      'last_activate',
      'display_depth',
      'order',
      'always_display',
      'constant',
      'force_insert',
      'percent'
    ]
  }

  /**
   * Check if a decorator name is valid
   */
  isValidDecorator(name: string): boolean {
    return this.getValidDecoratorNames().includes(name)
  }

  /**
   * Get decorator type
   */
  getDecoratorType(name: string): 'number' | 'boolean' | 'string' | null {
    switch (name) {
      case 'depth':
      case 'instruct_depth':
      case 'activate_after':
      case 'last_activate':
      case 'display_depth':
      case 'order':
      case 'force_insert':
      case 'percent':
        return 'number'
      
      case 'position':
        return 'string'
      
      case 'is_greeting':
      case 'always_display':
      case 'constant':
        return 'boolean'
      
      default:
        return null
    }
  }

  /**
   * Validate decorator value against type
   */
  validateDecoratorValueType(name: string, value: unknown): boolean {
    const type = this.getDecoratorType(name)
    if (!type) {
      return false
    }

    switch (type) {
      case 'number':
        return typeof value === 'number' && !isNaN(value)
      case 'boolean':
        return typeof value === 'boolean'
      case 'string':
        return typeof value === 'string'
      default:
        return false
    }
  }
}

/**
 * Create a decorator validator instance
 */
export function createDecoratorValidator(): CCV3DecoratorValidator {
  return new CCV3DecoratorValidator()
}

/**
 * Validate a decorator (convenience function)
 */
export function validateDecorator(decorator: LorebookDecorator): DecoratorValidationResult {
  const validator = createDecoratorValidator()
  return validator.validateDecorator(decorator)
}

/**
 * Validate all decorators in an entry (convenience function)
 */
export function validateEntryDecorators(entry: LorebookEntry): EntryDecoratorValidationResult {
  const validator = createDecoratorValidator()
  return validator.validateEntryDecorators(entry)
}
