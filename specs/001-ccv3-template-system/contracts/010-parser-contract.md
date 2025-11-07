# Parser Contract

**Version**: 1.0.0
**Status**: Phase 1 - Design
**Last Updated**: 2025-11-06

## Overview

The Parser contract defines interfaces for parsing character cards from various file formats (JSON, CHARX, PNG).

## Main Interface: Parser

```typescript
interface Parser<T = unknown> {
  /**
   * Parse input data into structured format
   * @param input - The data to parse (string, Buffer, or typed object)
   * @returns Promise resolving to ParseResult
   */
  parse(input: ParserInput): Promise<ParseResult<T>>

  /**
   * Validate input data structure without parsing
   * @param data - The data to validate
   * @returns Promise resolving to ValidationResult
   */
  validate(data: unknown): Promise<ValidationResult<T>>

  /**
   * Get supported file formats
   * @returns Array of supported format identifiers
   */
  getSupportedFormats(): FileFormat[]

  /**
   * Get file format from file extension
   * @param filename - Name of the file
   * @returns File format or null if unsupported
   */
  detectFormat(filename: string): FileFormat | null
}

type ParserInput = string | Buffer | object
```

## Contract Result Types

```typescript
interface ParseResult<T = unknown> {
  success: boolean
  data?: T
  format: FileFormat
  metadata?: ParseMetadata
  errors?: ParseError[]
  warnings?: ParseWarning[]
}

interface ParseMetadata {
  fileSize?: number
  parsingTime?: number
  version?: string
  encoding?: string
}

interface ParseError {
  code: ParseErrorCode
  message: string
  field?: string
  value?: unknown
  line?: number
  column?: number
}

type ParseErrorCode =
  | 'INVALID_FORMAT'
  | 'MISSING_FIELD'
  | 'INVALID_FIELD'
  | 'UNSUPPORTED_FEATURE'
  | 'PARSING_FAILED'
  | 'VALIDATION_FAILED'

interface ParseWarning {
  code: ParseWarningCode
  message: string
  field?: string
  suggestion?: string
}

type ParseWarningCode =
  | 'DEPRECATED_FIELD'
  | 'UNKNOWN_FIELD'
  | 'VERSION_MISMATCH'
  | 'NON_COMPLIANT_DATA'
```

## JSON Parser Contract

```typescript
interface JSONParser extends Parser<CharacterCardV3> {
  /**
   * Parse JSON string into CharacterCardV3
   * @param jsonString - JSON string
   * @returns Promise resolving to ParseResult
   */
  parseJSON(jsonString: string): Promise<ParseResult<CharacterCardV3>>

  /**
   * Parse JSON object directly
   * @param obj - Parsed JSON object
   * @returns Promise resolving to ParseResult
   */
  parseObject(obj: unknown): Promise<ParseResult<CharacterCardV3>>

  /**
   * Validate JSON data against CCV3 schema
   * @param data - JSON data to validate
   * @returns Promise resolving to ValidationResult
   */
  validateJSON(data: unknown): Promise<ValidationResult<CharacterCardV3>>
}
```

### JSON Parser Implementation Requirements

1. **Input validation**:
   - Check if input is valid JSON
   - Validate required fields (spec, spec_version, data)
   - Ensure spec equals 'chara_card_v3'

2. **Field validation**:
   - Validate all CCV3 required fields
   - Check field types match specification
   - Warn on unknown fields (if config allows)

3. **Version handling**:
   - Support spec_version 3.0
   - Warn on future versions
   - Backfill missing default fields

## CHARX Parser Contract

```typescript
interface CHARXParser extends Parser<CHARXFile> {
  /**
   * Parse CHARX (ZIP) buffer
   * @param buffer - ZIP file buffer
   * @returns Promise resolving to ParseResult
   */
  parseCHARX(buffer: Buffer): Promise<ParseResult<CHARXFile>>

  /**
   * Extract asset from CHARX file
   * @param file - CHARX file
   * @param uri - Asset URI (embedded://...)
   * @returns Promise resolving to Buffer or null
   */
  extractAsset(file: CHARXFile, uri: string): Promise<Buffer | null>

  /**
   * List all available assets
   * @param file - CHARX file
   * @returns Promise resolving to array of asset URIs
   */
  listAssets(file: CHARXFile): Promise<string[]>

  /**
   * Validate CHARX file structure
   * @param buffer - ZIP file buffer
   * @returns Promise resolving to ValidationResult
   */
  validateStructure(buffer: Buffer): Promise<ValidationResult<CHARXFile>>

  /**
   * Get file info from CHARX
   * @param file - CHARX file
   * @returns File metadata
   */
  getFileInfo(file: CHARXFile): CHARXFileInfo
}

interface CHARXFile {
  card: CharacterCardV3
  assets: Map<string, Buffer>
  metadata: CHARXFileMetadata
}

interface CHARXFileMetadata {
  cardPath: string
  assetPaths: string[]
  totalSize: number
  compressionUsed?: string
  entriesCount: number
}

interface CHARXFileInfo {
  name: string
  size: number
  lastModified: Date
  isDirectory: boolean
}
```

### CHARX Parser Implementation Requirements

1. **ZIP handling**:
   - Extract ZIP file
   - Validate ZIP structure
   - Check for required card.json

2. **Asset management**:
   - Load all assets from assets/ directory
   - Map file paths to embedded:// URIs
   - Validate asset types

3. **URI resolution**:
   - Support embedded:// scheme
   - Case-sensitive path matching
   - Validate URI format

4. **Error handling**:
   - Invalid ZIP file
   - Missing card.json
   - Corrupted asset files

## PNG Parser Contract

```typescript
interface PNGParser extends Parser<CharacterCardV3> {
  /**
   * Parse PNG buffer with embedded CCV3 data
   * @param buffer - PNG file buffer
   * @returns Promise resolving to ParseResult
   */
  parsePNG(buffer: Buffer): Promise<ParseResult<CharacterCardV3>>

  /**
   * Extract all tEXt chunks from PNG
   * @param buffer - PNG file buffer
   * @returns Promise resolving to array of PNG chunks
   */
  extractChunks(buffer: Buffer): Promise<PNGTextChunk[]>

  /**
   * Extract CCV3 data from tEXt chunk
   * @param chunk - tEXt chunk
   * @returns CharacterCardV3 or null
   */
  extractCCV3FromChunk(chunk: PNGTextChunk): CharacterCardV3 | null

  /**
   * Check if PNG has CCV3 data
   * @param buffer - PNG file buffer
   * @returns True if CCV3 data found
   */
  hasCCV3Data(buffer: Buffer): Promise<boolean>

  /**
   * Extract embedded assets from PNG
   * @param buffer - PNG file buffer
   * @returns Promise resolving to Map of asset URIs to Buffers
   */
  extractAssets(buffer: Buffer): Promise<Map<string, Buffer>>
}

interface PNGTextChunk {
  keyword: string
  text: string
  compression: number
}
```

### PNG Parser Implementation Requirements

1. **PNG parsing**:
   - Extract tEXt chunks
   - Find 'ccv3' chunk
   - Decode base64 data

2. **Data extraction**:
   - Parse JSON from base64 string
   - Validate CCV3 structure
   - Extract embedded assets

3. **Format validation**:
   - Verify PNG signature
   - Check for required chunks
   - Validate chunk data

4. **Asset handling**:
   - Parse chara-ext-asset_* chunks
   - Map to __asset: URIs
   - Decode base64 binary data

## Parser Factory Contract

```typescript
interface ParserFactory {
  /**
   * Create parser for specific format
   * @param format - File format
   * @returns Parser instance
   */
  createParser(format: FileFormat): Parser

  /**
   * Create auto-detecting parser
   * @returns Universal parser
   */
  createUniversalParser(): UniversalParser

  /**
   * Get parser for file
   * @param filename - File name
   * @returns Parser instance or null
   */
  getParserForFile(filename: string): Parser | null
}

interface UniversalParser {
  /**
   * Parse file with automatic format detection
   * @param input - File data
   * @param filename - File name (optional, for detection)
   * @returns Promise resolving to ParseResult
   */
  parse(
    input: ParserInput,
    filename?: string
  ): Promise<ParseResult<CharacterCardV3>>

  /**
   * Detect file format
   * @param input - File data
   * @param filename - File name (optional)
   * @returns Detected format
   */
  detectFormat(input: ParserInput, filename?: string): FileFormat
}
```

## Error Specifications

### JSON Parser Errors

```typescript
// INVALID_FORMAT
{
  code: 'INVALID_FORMAT',
  message: 'Input is not valid JSON',
  field: 'input'
}

// MISSING_FIELD
{
  code: 'MISSING_FIELD',
  message: 'Required field "spec" is missing',
  field: 'spec'
}

// INVALID_FIELD
{
  code: 'INVALID_FIELD',
  message: 'Field "spec" must be "chara_card_v3"',
  field: 'spec',
  value: 'wrong_value'
}
```

### CHARX Parser Errors

```typescript
// INVALID_FORMAT
{
  code: 'INVALID_FORMAT',
  message: 'Input is not a valid ZIP file',
  field: 'input'
}

// MISSING_FIELD
{
  code: 'MISSING_FIELD',
  message: 'CHARX file must contain card.json',
  field: 'card.json'
}
```

### PNG Parser Errors

```typescript
// INVALID_FORMAT
{
  code: 'INVALID_FORMAT',
  message: 'Input is not a valid PNG file',
  field: 'input'
}

// PARSING_FAILED
{
  code: 'PARSING_FAILED',
  message: 'Failed to extract CCV3 data from PNG',
  details: 'tEXt chunk not found'
}
```

## Testing Requirements

Each parser must pass:

1. **Valid input tests**:
   - Correctly formatted files
   - All supported features
   - Standard use cases

2. **Invalid input tests**:
   - Malformed data
   - Missing required fields
   - Invalid field values

3. **Edge case tests**:
   - Empty files
   - Large files
   - Unicode content
   - Special characters

4. **Error handling tests**:
   - All error conditions
   - Error message correctness
   - Partial parsing attempts

## Implementation Status

- [x] Contract defined
- [ ] Implementation
- [ ] Tests written
- [ ] Validated
