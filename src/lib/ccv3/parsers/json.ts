/**
 * JSON Parser Implementation
 *
 * Parses CCV3 character cards from JSON format
 */

import type {
  JSONParser as IJSONParser,
  ParseResult,
  ParseError,
  ParseWarning,
  CharacterCardV3,
  ValidationResult
} from '../types'
import { CharacterCardLoadError, ParseError as ParseErrorClass, UnsupportedFormatError } from '../types/errors'
import { CCV3Validator } from '../validation/validator'

/**
 * JSON Parser for CCV3 character cards
 */
export class JSONParser implements IJSONParser {
  private validator: CCV3Validator

  constructor(validator?: CCV3Validator) {
    this.validator = validator || new CCV3Validator()
  }

  /**
   * Parse JSON string into CharacterCardV3
   */
  async parseJSON(jsonString: string): Promise<ParseResult<CharacterCardV3>> {
    const startTime = Date.now()
    const errors: ParseError[] = []
    const warnings: ParseWarning[] = []

    try {
      // Parse JSON
      let parsed: unknown
      try {
        parsed = JSON.parse(jsonString)
      } catch (err) {
        return {
          success: false,
          format: 'json',
          errors: [
            {
              code: 'INVALID_FORMAT',
              message: 'Input is not valid JSON',
              field: 'input'
            }
          ]
        }
      }

      // Delegate to parseObject
      const result = await this.parseObject(parsed)
      result.metadata = {
        ...result.metadata,
        parsingTime: Date.now() - startTime,
        encoding: 'utf-8'
      }

      return result
    } catch (error) {
      const err = error as Error
      return {
        success: false,
        format: 'json',
        errors: [
          {
            code: 'PARSING_FAILED',
            message: err.message || 'Failed to parse JSON',
            field: 'input'
          }
        ],
        metadata: {
          parsingTime: Date.now() - startTime
        }
      }
    }
  }

  /**
   * Parse JSON object directly
   */
  async parseObject(obj: unknown): Promise<ParseResult<CharacterCardV3>> {
    const errors: ParseError[] = []
    const warnings: ParseWarning[] = []

    // Validate input is an object
    if (obj === null || obj === undefined) {
      return {
        success: false,
        format: 'json',
        errors: [
          {
            code: 'INVALID_FORMAT',
            message: 'Input is null or undefined',
            field: 'input'
          }
        ]
      }
    }

    if (typeof obj !== 'object') {
      return {
        success: false,
        format: 'json',
        errors: [
          {
            code: 'INVALID_FORMAT',
            message: 'Input is not an object',
            field: 'input',
            value: obj
          }
        ]
      }
    }

    const data = obj as Record<string, unknown>

    // Check required top-level fields
    if (!('spec' in data)) {
      return {
        success: false,
        format: 'json',
        errors: [
          {
            code: 'MISSING_FIELD',
            message: 'Required field "spec" is missing',
            field: 'spec'
          }
        ]
      }
    }

    if (!('spec_version' in data)) {
      return {
        success: false,
        format: 'json',
        errors: [
          {
            code: 'MISSING_FIELD',
            message: 'Required field "spec_version" is missing',
            field: 'spec_version'
          }
        ]
      }
    }

    if (!('data' in data)) {
      return {
        success: false,
        format: 'json',
        errors: [
          {
            code: 'MISSING_FIELD',
            message: 'Required field "data" is missing',
            field: 'data'
          }
        ]
      }
    }

    // Validate spec value
    if (data.spec !== 'chara_card_v3') {
      return {
        success: false,
        format: 'json',
        errors: [
          {
            code: 'INVALID_FIELD',
            message: 'Field "spec" must be "chara_card_v3"',
            field: 'spec',
            value: data.spec
          }
        ]
      }
    }

    // Validate spec_version value
    if (data.spec_version !== '3.0') {
      return {
        success: false,
        format: 'json',
        errors: [
          {
            code: 'INVALID_FIELD',
            message: 'Field "spec_version" must be "3.0"',
            field: 'spec_version',
            value: data.spec_version
          }
        ]
      }
    }

    // Validate data field is an object
    if (typeof data.data !== 'object' || data.data === null) {
      return {
        success: false,
        format: 'json',
        errors: [
          {
            code: 'INVALID_FIELD',
            message: 'Field "data" must be an object',
            field: 'data',
            value: data.data
          }
        ]
      }
    }

    // Validate required data fields
    const requiredDataFields = ['name', 'description', 'personality', 'scenario', 'first_mes']
    for (const field of requiredDataFields) {
      if (!(field in data.data)) {
        errors.push({
          code: 'MISSING_FIELD',
          message: `Required field "data.${field}" is missing`,
          field: `data.${field}`
        })
      }
    }

    if (errors.length > 0) {
      return {
        success: false,
        format: 'json',
        errors,
        data: undefined
      }
    }

    // Additional validation using the validator
    try {
      const validationResult = await this.validator.validateCharacterCard(obj)

      if (!validationResult.valid) {
        // Convert validation errors to parse errors
        const parseErrors: ParseError[] =
          validationResult.errors?.map((err) => ({
            code: 'VALIDATION_FAILED',
            message: err.message,
            field: err.instancePath
          })) || []

        return {
          success: false,
          format: 'json',
          errors: parseErrors
        }
      }

      // Return successful result
      return {
        success: true,
        format: 'json',
        data: validationResult.data as CharacterCardV3,
        warnings
      }
    } catch (error) {
      // Validation error
      const err = error as Error
      return {
        success: false,
        format: 'json',
        errors: [
          {
            code: 'VALIDATION_FAILED',
            message: err.message,
            field: 'data'
          }
        ]
      }
    }
  }

  /**
   * Validate JSON data against CCV3 schema
   */
  async validateJSON(data: unknown): Promise<ValidationResult<CharacterCardV3>> {
    try {
      return await this.validator.validateCharacterCard(data)
    } catch (error) {
      // Convert to ValidationResult format
      return {
        valid: false,
        data: undefined,
        errors: [
          {
            instancePath: '',
            schemaPath: '',
            keyword: 'validation',
            message: error instanceof Error ? error.message : 'Validation failed',
            params: {}
          }
        ]
      }
    }
  }

  /**
   * Parse input (from Parser interface)
   */
  async parse(input: string | Buffer | object): Promise<ParseResult<CharacterCardV3>> {
    if (typeof input === 'string') {
      return this.parseJSON(input)
    } else if (Buffer.isBuffer(input)) {
      return this.parseJSON(input.toString('utf-8'))
    } else {
      return this.parseObject(input)
    }
  }

  /**
   * Validate data (from Parser interface)
   */
  async validate(data: unknown): Promise<ValidationResult<CharacterCardV3>> {
    return this.validateJSON(data)
  }

  /**
   * Get supported formats (from Parser interface)
   */
  getSupportedFormats(): Array<'json'> {
    return ['json']
  }

  /**
   * Detect format from filename (from Parser interface)
   */
  detectFormat(filename: string): 'json' | null {
    const lower = filename.toLowerCase()
    if (lower.endsWith('.json') || lower.endsWith('.char')) {
      return 'json'
    }
    return null
  }
}
