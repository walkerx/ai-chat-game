/**
 * CCV3 Error System
 *
 * Custom error classes for the CCV3 template system.
 * Provides structured error handling with codes, details, and context.
 */

import type { FileFormat } from './character-card'

// ============================================================================
// Base Error Class
// ============================================================================

export abstract class CCV3Error extends Error {
  public readonly code: string
  public readonly details?: Record<string, unknown>
  public readonly timestamp: number

  constructor(
    message: string,
    code: string,
    details?: Record<string, unknown>
  ) {
    super(message)
    this.name = this.constructor.name
    this.code = code
    this.details = details
    this.timestamp = Date.now()

    // Maintains proper stack trace for where our error was thrown
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, this.constructor)
    }
  }

  /**
   * Convert error to JSON for logging/serialization
   */
  toJSON(): Record<string, unknown> {
    return {
      name: this.name,
      message: this.message,
      code: this.code,
      details: this.details,
      timestamp: this.timestamp,
      stack: this.stack
    }
  }

  /**
   * String representation of the error
   */
  toString(): string {
    return `[${this.code}] ${this.message}`
  }
}

// ============================================================================
// Parser Errors
// ============================================================================

export class CharacterCardLoadError extends CCV3Error {
  public readonly format?: FileFormat
  public readonly source?: string
  public readonly field?: string

  constructor(
    message: string,
    options: {
      code?: string
      format?: FileFormat
      source?: string
      field?: string
      details?: Record<string, unknown>
    } = {}
  ) {
    const {
      code = 'CHARACTER_CARD_LOAD_ERROR',
      format,
      source,
      field,
      details = {}
    } = options

    super(
      message,
      code,
      {
        ...details,
        format,
        source,
        field
      }
    )

    this.format = format
    this.source = source
    this.field = field
  }
}

export class ParseError extends CCV3Error {
  public readonly format: FileFormat
  public readonly field?: string
  public readonly value?: unknown

  constructor(
    format: FileFormat,
    message: string,
    options: {
      code?: string
      field?: string
      value?: unknown
      details?: Record<string, unknown>
    } = {}
  ) {
    const {
      code = 'PARSE_ERROR',
      field,
      value,
      details = {}
    } = options

    super(
      message,
      code,
      {
        ...details,
        format,
        field,
        value
      }
    )

    this.format = format
    this.field = field
    this.value = value
  }
}

export class UnsupportedFormatError extends CharacterCardLoadError {
  constructor(format: string, details?: Record<string, unknown>) {
    super(
      `Unsupported character card format: ${format}`,
      {
        code: 'UNSUPPORTED_FORMAT',
        format: format as FileFormat,
        details
      }
    )
  }
}

export class InvalidFileStructureError extends CharacterCardLoadError {
  constructor(
    message: string,
    options: {
      field?: string
      source?: string
      details?: Record<string, unknown>
    } = {}
  ) {
    super(
      message,
      {
        code: 'INVALID_FILE_STRUCTURE',
        field: options.field,
        source: options.source,
        details: options.details
      }
    )
  }
}

// ============================================================================
// Validation Errors
// ============================================================================

export class ValidationError extends CCV3Error {
  public readonly schemaPath: string
  public readonly errors: Array<{
    instancePath: string
    schemaPath: string
    keyword: string
    message: string
    params: Record<string, unknown>
  }>

  constructor(
    message: string,
    schemaPath: string,
    errors: Array<{
      instancePath: string
      schemaPath: string
      keyword: string
      message: string
      params: Record<string, unknown>
    }>,
    details?: Record<string, unknown>
  ) {
    super(
      message,
      'VALIDATION_ERROR',
      {
        ...details,
        schemaPath,
        errors
      }
    )

    this.schemaPath = schemaPath
    this.errors = errors
  }
}

export class SchemaCompilationError extends CCV3Error {
  public readonly schemaPath: string

  constructor(
    message: string,
    schemaPath: string,
    details?: Record<string, unknown>
  ) {
    super(
      message,
      'SCHEMA_COMPILATION_ERROR',
      {
        ...details,
        schemaPath
      }
    )

    this.schemaPath = schemaPath
  }
}

// ============================================================================
// Template Engine Errors
// ============================================================================

export class TemplateRenderError extends CCV3Error {
  public readonly template: string
  public readonly position?: number

  constructor(
    message: string,
    template: string,
    options: {
      code?: string
      position?: number
      details?: Record<string, unknown>
    } = {}
  ) {
    const {
      code = 'TEMPLATE_RENDER_ERROR',
      position,
      details = {}
    } = options

    super(
      message,
      code,
      {
        ...details,
        template,
        position
      }
    )

    this.template = template
    this.position = position
  }
}

export class CBSSyntaxError extends TemplateRenderError {
  constructor(
    message: string,
    template: string,
    position: number,
    details?: Record<string, unknown>
  ) {
    super(
      message,
      template,
      {
        code: 'CBS_SYNTAX_ERROR',
        position,
        details
      }
    )
  }
}

export class TemplateCompilationError extends TemplateRenderError {
  constructor(
    message: string,
    template: string,
    details?: Record<string, unknown>
  ) {
    super(
      message,
      template,
      {
        code: 'TEMPLATE_COMPILATION_ERROR',
        details
      }
    )
  }
}

export class MissingTemplateVariableError extends TemplateRenderError {
  public readonly variableName: string

  constructor(
    template: string,
    variableName: string,
    details?: Record<string, unknown>
  ) {
    const code = 'MISSING_TEMPLATE_VARIABLE'
    const position: number | undefined = undefined

    // Call parent constructor with correct parameters
    const parentDetails = {
      ...details,
      position,
      variableName
    }

    super(
      `Missing required template variable: ${variableName}`,
      template,
      {
        code,
        position,
        details: parentDetails
      }
    )

    this.variableName = variableName
  }
}

// ============================================================================
// Lorebook Errors
// ============================================================================

export class LorebookError extends CCV3Error {
  public readonly entryId?: string | number

  constructor(
    message: string,
    options: {
      code?: string
      entryId?: string | number
      details?: Record<string, unknown>
    } = {}
  ) {
    const {
      code = 'LOREBOOK_ERROR',
      entryId,
      details = {}
    } = options

    super(
      message,
      code,
      {
        ...details,
        entryId
      }
    )

    this.entryId = entryId
  }
}

export class LorebookMatchingError extends LorebookError {
  constructor(
    message: string,
    entryId?: string | number,
    details?: Record<string, unknown>
  ) {
    super(message, {
      code: 'LOREBOOK_MATCHING_ERROR',
      entryId,
      details
    })
  }
}

export class LorebookDecoratorError extends LorebookError {
  public readonly decoratorName: string

  constructor(
    message: string,
    decoratorName: string,
    details?: Record<string, unknown>
  ) {
    super(message, {
      code: 'LOREBOOK_DECORATOR_ERROR',
      entryId: undefined,
      details
    })

    this.decoratorName = decoratorName
  }
}

export class TokenBudgetExceededError extends LorebookError {
  public readonly usedTokens: number
  public readonly budget: number

  constructor(
    usedTokens: number,
    budget: number,
    details?: Record<string, unknown>
  ) {
    const message = `Token budget exceeded: ${usedTokens}/${budget}`
    const code = 'TOKEN_BUDGET_EXCEEDED'
    const entryId = undefined

    super(message, {
      code,
      entryId,
      details: {
        ...details,
        usedTokens,
        budget
      }
    })

    this.usedTokens = usedTokens
    this.budget = budget
  }
}

export class InvalidRegexPatternError extends LorebookError {
  public readonly pattern: string
  public readonly error: Error

  constructor(
    pattern: string,
    error: Error,
    details?: Record<string, unknown>
  ) {
    const message = `Invalid regex pattern "${pattern}": ${error.message}`
    const code = 'INVALID_REGEX_PATTERN'
    const entryId = undefined

    super(message, {
      code,
      entryId,
      details: {
        ...details,
        pattern,
        error: error.message
      }
    })

    this.pattern = pattern
    this.error = error
  }
}

// ============================================================================
// Asset Management Errors
// ============================================================================

export class AssetError extends CCV3Error {
  public readonly uri: string

  constructor(
    message: string,
    uri: string,
    options: {
      code?: string
      details?: Record<string, unknown>
    } = {}
  ) {
    const {
      code = 'ASSET_ERROR',
      details = {}
    } = options

    super(
      message,
      code,
      {
        ...details,
        uri
      }
    )

    this.uri = uri
  }
}

export class AssetLoadError extends AssetError {
  constructor(
    uri: string,
    message: string,
    details?: Record<string, unknown>
  ) {
    super(
      message,
      uri,
      {
        code: 'ASSET_LOAD_ERROR',
        details
      }
    )
  }
}

export class AssetNotFoundError extends AssetError {
  constructor(uri: string, details?: Record<string, unknown>) {
    super(
      `Asset not found: ${uri}`,
      uri,
      {
        code: 'ASSET_NOT_FOUND',
        details
      }
    )
  }
}

export class AssetCacheError extends AssetError {
  constructor(
    uri: string,
    message: string,
    details?: Record<string, unknown>
  ) {
    super(
      message,
      uri,
      {
        code: 'ASSET_CACHE_ERROR',
        details
      }
    )
  }
}

// ============================================================================
// System Errors
// ============================================================================

export class SystemInitializationError extends CCV3Error {
  constructor(
    message: string,
    component?: string,
    details?: Record<string, unknown>
  ) {
    super(
      message,
      'SYSTEM_INITIALIZATION_ERROR',
      {
        ...details,
        component
      }
    )
  }
}

export class ConfigurationError extends CCV3Error {
  public readonly configPath: string

  constructor(
    message: string,
    configPath: string,
    details?: Record<string, unknown>
  ) {
    super(
      message,
      'CONFIGURATION_ERROR',
      {
        ...details,
        configPath
      }
    )

    this.configPath = configPath
  }
}

export class ResourceLimitError extends CCV3Error {
  public readonly resourceType: string
  public readonly current: number
  public readonly limit: number

  constructor(
    resourceType: string,
    current: number,
    limit: number,
    details?: Record<string, unknown>
  ) {
    super(
      `${resourceType} limit exceeded: ${current}/${limit}`,
      'RESOURCE_LIMIT_EXCEEDED',
      {
        ...details,
        resourceType,
        current,
        limit
      }
    )

    this.resourceType = resourceType
    this.current = current
    this.limit = limit
  }
}

// ============================================================================
// Error Type Guards
// ============================================================================

export const isCCV3Error = (error: unknown): error is CCV3Error => {
  return error instanceof CCV3Error
}

export const isCharacterCardLoadError = (
  error: unknown
): error is CharacterCardLoadError => {
  return error instanceof CharacterCardLoadError
}

export const isValidationError = (
  error: unknown
): error is ValidationError => {
  return error instanceof ValidationError
}

export const isTemplateRenderError = (
  error: unknown
): error is TemplateRenderError => {
  return error instanceof TemplateRenderError
}

export const isLorebookError = (
  error: unknown
): error is LorebookError => {
  return error instanceof LorebookError
}

export const isAssetError = (error: unknown): error is AssetError => {
  return error instanceof AssetError
}
