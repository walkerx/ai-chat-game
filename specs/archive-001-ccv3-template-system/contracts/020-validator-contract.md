# Validator Contract

**Version**: 1.0.0
**Status**: Phase 1 - Design
**Last Updated**: 2025-11-06

## Overview

The Validator contract defines interfaces for validating data using AJV (Another JSON Schema Validator) according to CCV3 specification.

## Main Interface: AJVValidator

```typescript
interface AJVValidator {
  /**
   * Validate data against a schema
   * @param schema - JSON schema
   * @param data - Data to validate
   * @returns Promise resolving to ValidationResult
   */
  validate<T>(schema: JSONSchema, data: unknown): Promise<ValidationResult<T>>

  /**
   * Compile schema for repeated use
   * @param schema - JSON schema
   * @returns Promise resolving to compiled validation function
   */
  compile<T>(schema: JSONSchema): Promise<CompiledValidator<T>>

  /**
   * Validate data with compiled schema
   * @param validator - Compiled validator
   * @param data - Data to validate
   * @returns Validation result
   */
  validateWithCompiled<T>(
    validator: CompiledValidator<T>,
    data: unknown
  ): ValidationResult<T>

  /**
   * Add custom format validator
   * @param name - Format name
   * @param format - Format validator
   */
  addFormat(name: string, format: FormatValidator): void

  /**
   * Add custom keyword
   * @param keyword - Keyword name
   * @param definition - Keyword definition
   */
  addKeyword(keyword: string, definition: KeywordDefinition): void

  /**
   * Get validation errors in human-readable format
   * @param errors - AJV errors
   * @returns Formatted error messages
   */
  formatErrors(errors: AjvError[]): FormattedError[]

  /**
   * Validate CCV3 character card
   * @param card - Character card to validate
   * @returns Promise resolving to ValidationResult
   */
  validateCharacterCard(card: unknown): Promise<ValidationResult<CharacterCardV3>>

  /**
   * Validate lorebook
   * @param lorebook - Lorebook to validate
   * @returns Promise resolving to ValidationResult
   */
  validateLorebook(lorebook: unknown): Promise<ValidationResult<Lorebook>>
}
```

## Result Types

```typescript
interface ValidationResult<T = unknown> {
  valid: boolean
  data?: T
  errors?: ValidationError[]
  warnings?: ValidationWarning[]
  metadata?: ValidationMetadata
}

interface ValidationError {
  instancePath: string
  schemaPath: string
  keyword: string
  message: string
  params: Record<string, unknown>
  data?: unknown
}

interface ValidationWarning {
  code: string
  message: string
  instancePath?: string
  suggestion?: string
}

interface ValidationMetadata {
  validationTime: number
  schemaVersion: string
  errorCount: number
  warningCount: number
}

interface CompiledValidator<T> {
  (data: unknown): data is T
  errors?: AjvError[]
}
```

## Type Definitions

```typescript
// AJV types
type JSONSchema = object
type AjvError = {
  instancePath: string
  schemaPath: string
  keyword: string
  message: string
  params: Record<string, unknown>
}

type FormatValidator = string | RegExp | ((data: string) => boolean)

interface KeywordDefinition {
  type?: string | string[]
  schemaType?: string | string[]
  macro?: (schema: object, parentSchema: object) => object
  // ... other AJV keyword options
}

interface FormattedError {
  field: string
  message: string
  value?: unknown
  code: string
}
```

## CCV3 Specific Validators

```typescript
interface CCV3Validator extends AJVValidator {
  /**
   * Validate character card spec field
   * @param spec - Spec value
   * @returns True if valid
   */
  validateSpec(spec: unknown): boolean

  /**
   * Validate spec version
   * @param version - Version value
   * @returns True if valid
   */
  validateSpecVersion(version: unknown): boolean

  /**
   * Validate required CCV3 fields
   * @param data - Data to validate
   * @returns ValidationResult
   */
  validateRequiredFields(data: CharacterCardV3['data']): ValidationResult

  /**
   * Validate assets array
   * @param assets - Assets to validate
   * @returns ValidationResult
   */
  validateAssets(assets: unknown): ValidationResult<CharacterAsset[]>

  /**
   * Validate lorebook entry
   * @param entry - Entry to validate
   * @returns ValidationResult
   */
  validateLorebookEntry(entry: unknown): ValidationResult<LorebookEntry>

  /**
   * Validate creator notes
   * @param notes - Notes to validate
   * @returns True if valid
   */
  validateCreatorNotes(notes: unknown): boolean

  /**
   * Validate nickname
   * @param nickname - Nickname to validate
   * @returns True if valid
   */
  validateNickname(nickname: unknown): boolean

  /**
   * Validate asset URI
   * @param uri - URI to validate
   * @returns True if valid
   */
  validateAssetURI(uri: unknown): boolean
}
```

## Schema Management

```typescript
interface SchemaManager {
  /**
   * Get CCV3 character card schema
   * @returns JSON schema object
   */
  getCharacterCardSchema(): JSONSchema

  /**
   * Get lorebook schema
   * @returns JSON schema object
   */
  getLorebookSchema(): JSONSchema

  /**
   * Get lorebook entry schema
   * @returns JSON schema object
   */
  getLorebookEntrySchema(): JSONSchema

  /**
   * Register custom schema
   * @param name - Schema name
   * @param schema - Schema object
   */
  registerSchema(name: string, schema: JSONSchema): void

  /**
   * Get registered schema
   * @param name - Schema name
   * @returns Schema object or null
   */
  getSchema(name: string): JSONSchema | null

  /**
   * Validate schema structure
   * @param schema - Schema to validate
   * @returns True if valid
   */
  validateSchemaStructure(schema: unknown): boolean
}
```

## Error Formatter

```typescript
interface ErrorFormatter {
  /**
   * Format validation errors for display
   * @param errors - Validation errors
   * @param options - Formatting options
   * @returns Formatted error messages
   */
  formatForDisplay(
    errors: ValidationError[],
    options?: FormatOptions
  ): FormattedErrorMessage[]

  /**
   * Format errors for logging
   * @param errors - Validation errors
   * @returns Log-formatted error strings
   */
  formatForLogging(errors: ValidationError[]): string[]

  /**
   * Get error suggestions
   * @param error - Validation error
   * @returns Suggested fixes
   */
  getErrorSuggestions(error: ValidationError): string[]

  /**
   * Group errors by field
   * @param errors - Validation errors
   * @returns Map of field to errors
   */
  groupErrorsByField(errors: ValidationError[]): Map<string, ValidationError[]>
}

interface FormatOptions {
  includeFieldName?: boolean
  includeValue?: boolean
  includePath?: boolean
  groupByField?: boolean
  maxErrors?: number
}

interface FormattedErrorMessage {
  field: string
  message: string
  code: string
  value?: unknown
  path: string
  suggestions?: string[]
}
```

## Configuration

```typescript
interface ValidatorConfig {
  strict: boolean
  allErrors: boolean
  verbose: boolean
  coerceTypes: boolean
  useDefaults: boolean
  removeAdditional: boolean
  ownProperties: boolean
  allowUnknownFormats: boolean
  formats?: Record<string, FormatValidator>
  keywords?: Record<string, KeywordDefinition>
  schemas?: Record<string, JSONSchema>
}

interface ValidationOptions {
  config: Partial<ValidatorConfig>
  locale: string
  timeout?: number
  maxErrors?: number
  failFast?: boolean
}
```

## Built-in Formats

The validator must support these CCV3-specific formats:

```typescript
const BUILTIN_FORMATS = {
  // CCV3 specific
  'ccv3-spec': /^chara_card_v3$/,
  'ccv3-version': /^\d+\.\d+$/,
  'asset-type': /^(icon|background|user_icon|emotion|x_.+)$/,
  'lorebook-position': /^(before_char|after_char)$/,
  'datetime': /^\d{10}$/, // Unix timestamp
  'uri-embedded': /^embedded:\/\/.+/,
  'uri-ccdefault': /^ccdefault:$/,
  'locale-code': /^[a-z]{2}$/, // ISO 639-1
} as const
```

## Error Specifications

### Validation Errors

```typescript
// INVALID_SPEC
{
  code: 'INVALID_SPEC',
  message: 'Field "spec" must be "chara_card_v3"',
  instancePath: '/spec',
  keyword: 'const',
  params: { allowedValue: 'chara_card_v3' }
}

// MISSING_REQUIRED
{
  code: 'MISSING_REQUIRED',
  message: 'Field "data.name" is required',
  instancePath: '/data/name',
  keyword: 'required',
  params: { missingProperty: 'name' }
}

// INVALID_TYPE
{
  code: 'INVALID_TYPE',
  message: 'Field "data.tags" must be an array',
  instancePath: '/data/tags',
  keyword: 'type',
  params: { type: 'array' }
}

// INVALID_FORMAT
{
  code: 'INVALID_FORMAT',
  message: 'Field "data.assets[0].type" must match format "asset-type"',
  instancePath: '/data/assets/0/type',
  keyword: 'format',
  params: { format: 'asset-type' }
}
```

### Schema Errors

```typescript
// SCHEMA_INVALID
{
  code: 'SCHEMA_INVALID',
  message: 'Schema structure is invalid',
  details: 'Missing required properties'
}

// SCHEMA_COMPILE_ERROR
{
  code: 'SCHEMA_COMPILE_ERROR',
  message: 'Failed to compile schema',
  details: 'Circular reference detected'
}
```

## Testing Requirements

Validator must pass:

1. **Schema validation**:
   - Valid CCV3 character cards
   - Valid lorebooks
   - Valid lorebook entries

2. **Invalid data tests**:
   - Missing required fields
   - Invalid field types
   - Invalid formats
   - Invalid values

3. **Edge cases**:
   - Empty objects
   - Null/undefined values
   - Extra properties
   - Deeply nested structures

4. **Error handling**:
   - Invalid schemas
   - Compilation errors
   - Timeout errors
   - Memory errors

5. **Performance**:
   - Large objects
   - Many validations
   - Schema compilation speed
   - Error formatting speed

## Implementation Status

- [x] Contract defined
- [ ] Implementation
- [ ] Tests written
- [ ] Validated
