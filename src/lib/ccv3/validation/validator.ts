/**
 * CCV3 Validator Interface
 *
 * High-level validator interface that provides CCV3-specific validation
 * methods and integrates with AJV for schema validation.
 */

import { CCV3AJVValidator, createAJVValidator } from './ajv'
import { CCV3_SCHEMA, getCCV3Schema } from './schema'
import { ValidationError } from '../types/errors'
import type {
  CharacterCardV3,
  Lorebook,
  LorebookEntry,
  ValidationResult
} from '../types'

/**
 * Main validator class for CCV3
 */
export class CCV3Validator {
  private ajvValidator: CCV3AJVValidator
  private schemaCache: Map<string, unknown> = new Map()

  constructor(ajvValidator?: CCV3AJVValidator) {
    this.ajvValidator = ajvValidator || createAJVValidator()
    this.initializeSchemas()
  }

  /**
   * Initialize built-in schemas
   */
  private initializeSchemas(): void {
    // Pre-compile CCV3 schema
    this.schemaCache.set('ccv3-character-card', CCV3_SCHEMA)
    this.schemaCache.set('ccv3-lorebook', getCCV3Schema('lorebook'))
  }

  /**
   * Validate a character card against the CCV3 schema
   */
  async validateCharacterCard(
    data: unknown
  ): Promise<ValidationResult<CharacterCardV3>> {
    const schema = this.schemaCache.get('ccv3-character-card')
    if (!schema) {
      throw new Error('CCV3 schema not initialized')
    }

    const result = await this.ajvValidator.validate<CharacterCardV3>(
      schema,
      data as CharacterCardV3
    )

    if (!result.valid) {
      const errorCount = result.errors?.length || 0
      throw new ValidationError(
        `Character card validation failed: ${errorCount} error(s)`,
        'character-card',
        result.errors || []
      )
    }

    return result as ValidationResult<CharacterCardV3>
  }

  /**
   * Validate a lorebook against the lorebook schema
   */
  async validateLorebook(data: unknown): Promise<ValidationResult<Lorebook>> {
    const schema = this.schemaCache.get('ccv3-lorebook')
    if (!schema) {
      throw new Error('Lorebook schema not initialized')
    }

    const result = await this.ajvValidator.validate<Lorebook>(
      schema,
      data as Lorebook
    )

    if (!result.valid && result.errors && result.data) {
      throw new ValidationError(
        `Lorebook validation failed: ${result.errors.length} error(s)`,
        'lorebook',
        result.errors
      )
    }

    return result as ValidationResult<Lorebook>
  }

  /**
   * Validate a lorebook entry (for runtime validation)
   */
  async validateLorebookEntry(
    entry: unknown
  ): Promise<ValidationResult<LorebookEntry>> {
    // Use a minimal schema for lorebook entry validation
    const entrySchema = {
      type: 'object',
      additionalProperties: false,
      required: ['keys', 'content', 'extensions', 'enabled', 'insertion_order', 'use_regex'],
      properties: {
        keys: {
          type: 'array',
          minItems: 1,
          items: { type: 'string' }
        },
        content: { type: 'string' },
        extensions: { type: 'object' },
        enabled: { type: 'boolean' },
        insertion_order: { type: 'integer', minimum: 0 },
        use_regex: { type: 'boolean' },
        constant: { type: 'boolean' },
        name: { type: 'string' },
        priority: { type: 'integer' },
        id: { type: ['string', 'integer'] },
        comment: { type: 'string' },
        selective: { type: 'boolean' },
        secondary_keys: {
          type: 'array',
          items: { type: 'string' }
        },
        position: { type: 'string', enum: ['before_char', 'after_char'] }
      }
    }

    return this.ajvValidator.validate<LorebookEntry>(
      entrySchema,
      entry as LorebookEntry
    )
  }

  /**
   * Validate arbitrary data against a custom schema
   */
  async validateWithSchema<T>(
    schema: unknown,
    data: T
  ): Promise<ValidationResult<T>> {
    return this.ajvValidator.validate<T>(schema, data)
  }

  /**
   * Add a custom schema to the validator
   */
  addSchema(name: string, schema: unknown): void {
    this.schemaCache.set(name, schema)
  }

  /**
   * Get a schema by name
   */
  getSchema(name: string): unknown | undefined {
    return this.schemaCache.get(name)
  }

  /**
   * Check if a schema exists
   */
  hasSchema(name: string): boolean {
    return this.schemaCache.has(name)
  }

  /**
   * Remove a schema from the cache
   */
  removeSchema(name: string): boolean {
    return this.schemaCache.delete(name)
  }

  /**
   * Clear all custom schemas (keeps built-in schemas)
   */
  clearCustomSchemas(): void {
    const builtInSchemas = new Set(['ccv3-character-card', 'ccv3-lorebook'])
    for (const name of this.schemaCache.keys()) {
      if (!builtInSchemas.has(name)) {
        this.schemaCache.delete(name)
      }
    }
  }

  /**
   * Get validator statistics
   */
  getStats() {
    return {
      schemas: this.schemaCache.size,
      ajvStats: this.ajvValidator.getStats()
    }
  }

  /**
   * Clear the AJV cache
   */
  clearCache(): void {
    this.ajvValidator.clearCache()
    this.clearCustomSchemas()
  }
}

/**
 * Create a default validator instance
 */
export function createValidator(): CCV3Validator {
  return new CCV3Validator()
}

/**
 * Default singleton instance (for convenience)
 */
let defaultValidator: CCV3Validator | null = null

export function getDefaultValidator(): CCV3Validator {
  if (!defaultValidator) {
    defaultValidator = createValidator()
  }
  return defaultValidator
}

/**
 * Utility function to quickly validate a character card
 */
export async function quickValidateCharacterCard(
  data: unknown
): Promise<{ valid: boolean; errors?: string[] }> {
  try {
    const validator = getDefaultValidator()
    const result = await validator.validateCharacterCard(data)

    if (result.valid) {
      return { valid: true }
    }

    return {
      valid: false,
      errors: result.errors?.map((e) => `${e.instancePath}: ${e.message}`) ||
        ['Unknown validation error']
    }
  } catch (error) {
    return {
      valid: false,
      errors: [error instanceof Error ? error.message : 'Unknown error']
    }
  }
}

/**
 * Utility function to quickly validate a lorebook
 */
export async function quickValidateLorebook(
  data: unknown
): Promise<{ valid: boolean; errors?: string[] }> {
  try {
    const validator = getDefaultValidator()
    const result = await validator.validateLorebook(data)

    if (result.valid) {
      return { valid: true }
    }

    return {
      valid: false,
      errors: result.errors?.map((e) => `${e.instancePath}: ${e.message}`) ||
        ['Unknown validation error']
    }
  } catch (error) {
    return {
      valid: false,
      errors: [error instanceof Error ? error.message : 'Unknown error']
    }
  }
}
