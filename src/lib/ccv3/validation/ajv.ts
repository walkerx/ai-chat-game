/**
 * AJV Validator Configuration
 *
 * Configures AJV (Another JSON Schema Validator) for CCV3 validation
 * with proper error handling and format validators.
 */

import Ajv, { type ErrorObject } from 'ajv'
import addFormats from 'ajv-formats'
import { ValidationError, SchemaCompilationError } from '../types/errors'
import type { ValidationResult, AJVValidator, FormatValidator } from '../types'

/**
 * Create and configure an AJV instance for CCV3 validation
 */
export function createAJVInstance(): Ajv {
  const ajv = new Ajv({
    allErrors: true,
    verbose: true,
    strict: true,
    allowUnionTypes: true,
    coerceTypes: true,
    useDefaults: true,
    removeAdditional: false,
    // Custom error messages
    messages: true,
    // Unicode support
    unicode: true,
    // Schema validation
    validateSchema: true,
    ownProperties: true
  } as any)

  // Add format validators for common patterns
  addFormats(ajv)

  // Custom format: ccv3-spec
  ajv.addFormat('ccv3-spec', {
    type: 'string',
    validate: (value: string) => value === 'chara_card_v3'
  })

  // Custom format: ccv3-version
  ajv.addFormat('ccv3-version', {
    type: 'string',
    validate: (value: string) => value === '3.0'
  })

  // Custom format: asset-uri
  ajv.addFormat('asset-uri', {
    type: 'string',
    validate: (value: string) => {
      return (
        value.startsWith('embedded://') ||
        value.startsWith('ccdefault:') ||
        value.startsWith('http://') ||
        value.startsWith('https://') ||
        value.startsWith('data:')
      )
    }
  })

  // Custom format: timestamp
  ajv.addFormat('timestamp', {
    type: 'number',
    validate: (value: number) => {
      return Number.isInteger(value) && value > 0
    }
  })

  // Custom format: positive-integer
  ajv.addFormat('positive-integer', {
    type: 'number',
    validate: (value: number) => {
      return Number.isInteger(value) && value >= 0
    }
  })

  // Custom format: non-negative-integer
  ajv.addFormat('non-negative-integer', {
    type: 'number',
    validate: (value: number) => {
      return Number.isInteger(value) && value >= 0
    }
  })

  // Custom format: token-budget
  ajv.addFormat('token-budget', {
    type: 'number',
    validate: (value: number) => {
      return (
        Number.isInteger(value) &&
        value >= 0 &&
        value <= 12000 // Max token limit per constitution
      )
    }
  })

  return ajv
}

/**
 * Wrapper class for AJV validator with CCV3-specific functionality
 */
export class CCV3AJVValidator implements AJVValidator {
  private ajv: Ajv
  private compiledSchemas: Map<string, unknown> = new Map()

  constructor(ajvInstance?: Ajv) {
    this.ajv = ajvInstance || createAJVInstance()
  }

  /**
   * Validate data against a schema
   */
  async validate<T>(
    schema: unknown,
    data: T
  ): Promise<ValidationResult<T>> {
    try {
      // Compile schema if not already compiled
      const schemaKey = JSON.stringify(schema)
      let validateFn = this.compiledSchemas.get(schemaKey) as any

      if (!validateFn) {
        validateFn = (this.ajv as any).compile(schema)
        this.compiledSchemas.set(schemaKey, validateFn)
      }

      // Perform validation
      const valid = validateFn(data)

      if (valid) {
        return {
          valid: true,
          data
        }
      }

      // Convert AJV errors to ValidationError format
      const errors = this.ajv.errors?.map(this.formatAJVError) || []

      return {
        valid: false,
        data,
        errors
      }
    } catch (error) {
      if (error instanceof Error) {
        throw new SchemaCompilationError(
          `Failed to compile or validate schema: ${error.message}`,
          'unknown',
          { originalError: error.message }
        )
      }
      throw error
    }
  }

  /**
   * Compile a schema for later use
   */
  async compile<T>(schema: unknown): Promise<(data: T) => data is T> {
    try {
      const validateFn = (this.ajv as any).compile(schema)

      // Return type guard function
      return (data: T): data is T => {
        return validateFn(data)
      }
    } catch (error) {
      if (error instanceof Error) {
        throw new SchemaCompilationError(
          `Failed to compile schema: ${error.message}`,
          'unknown',
          { originalError: error.message }
        )
      }
      throw error
    }
  }

  /**
   * Add a custom format validator
   */
  addFormat(name: string, format: FormatValidator): void {
    this.ajv.addFormat(name, format)
  }

  /**
   * Add a custom keyword
   */
  addKeyword(
    keyword: string,
    definition: import('ajv').KeywordDefinition
  ): void {
    ;(this.ajv as any).addKeyword(keyword, definition)
  }

  /**
   * Format an AJV error object into our ValidationError format
   */
  private formatAJVError(error: ErrorObject) {
    return {
      instancePath: error.instancePath || '',
      schemaPath: error.schemaPath || '',
      keyword: error.keyword,
      message: error.message || 'Validation error',
      params: error.params || {}
    }
  }

  /**
   * Get statistics about the validator
   */
  getStats() {
    return {
      compiledSchemas: this.compiledSchemas.size,
      ajvVersion: (this.ajv as any).version || 'unknown'
    }
  }

  /**
   * Clear the schema cache
   */
  clearCache(): void {
    this.compiledSchemas.clear()
  }
}

/**
 * Create a default AJV validator instance
 */
export function createAJVValidator(): CCV3AJVValidator {
  return new CCV3AJVValidator()
}

/**
 * Default singleton instance (for convenience)
 */
let defaultValidator: CCV3AJVValidator | null = null

export function getDefaultAJVValidator(): CCV3AJVValidator {
  if (!defaultValidator) {
    defaultValidator = createAJVValidator()
  }
  return defaultValidator
}
