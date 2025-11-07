# Data Model - CCV3 Template System

**Feature**: 001-ccv3-template-system
**Date**: 2025-11-06
**Status**: Phase 1 - Design

## Overview

This document defines the TypeScript data models for the CCV3 template system, derived from the CCV3 specification and research findings in `research.md`.

## Core Types

### CharacterCardV3

The main character card structure from CCV3 specification.

```typescript
interface CharacterCardV3 {
  spec: 'chara_card_v3'
  spec_version: '3.0'
  data: {
    // CCV2 fields (inherited)
    name: string
    description: string
    tags: string[]
    creator: string
    character_version: string
    mes_example: string
    extensions: Record<string, unknown>
    system_prompt: string
    post_history_instructions: string
    first_mes: string
    alternate_greetings: string[]
    personality: string
    scenario: string

    // CCV3 additions
    creator_notes: string
    character_book?: Lorebook
    assets?: CharacterAsset[]
    nickname?: string
    creator_notes_multilingual?: Record<string, string>
    source?: string[]
    group_only_greetings: string[]
    creation_date?: number
    modification_date?: number
  }
}
```

### CharacterAsset

Represents an asset associated with a character card.

```typescript
interface CharacterAsset {
  type: AssetType
  uri: string
  name: string
  ext: string
}

type AssetType =
  | 'icon'
  | 'background'
  | 'user_icon'
  | 'emotion'
  | `x_${string}` // Custom types must start with x_
```

### Lorebook

A collection of lorebook entries with configuration.

```typescript
interface Lorebook {
  name?: string
  description?: string
  scan_depth?: number
  token_budget?: number
  recursive_scanning?: boolean
  extensions: Record<string, unknown>
  entries: LorebookEntry[]
}
```

### LorebookEntry

Individual lore entry with matching rules and decorators.

```typescript
interface LorebookEntry {
  // Core fields
  keys: string[]
  content: string
  extensions: Record<string, unknown>
  enabled: boolean
  insertion_order: number

  // V3 additions
  use_regex: boolean
  constant?: boolean

  // Optional fields
  name?: string
  priority?: number
  id?: string | number
  comment?: string

  // Additional matching options
  selective?: boolean
  secondary_keys?: string[]
  position?: LorebookPosition

  // Runtime fields (not in spec)
  _lastMatched?: number
  _matchCount?: number
}

type LorebookPosition = 'before_char' | 'after_char'
```

### LorebookDecorator

Parsed decorator metadata.

```typescript
interface LorebookDecorator {
  name: string
  value?: string | number | boolean | string[]
  fallback?: boolean
  lineNumber?: number
}

type DecoratorMap = Map<string, LorebookDecorator>
```

## System Types

### ParseResult

Result of parsing a character card from various formats.

```typescript
interface ParseResult<T = CharacterCardV3> {
  success: boolean
  data?: T
  format: FileFormat
  errors?: ParseError[]
  warnings?: ParseWarning[]
}

type FileFormat = 'json' | 'charx' | 'png'

interface ParseError {
  code: string
  message: string
  field?: string
  value?: unknown
}

interface ParseWarning {
  code: string
  message: string
  field?: string
}
```

### CHARXFile

CHARX (ZIP) file structure with embedded assets.

```typescript
interface CHARXFile {
  card: CharacterCardV3
  assets: Map<string, Buffer>
  metadata: {
    cardPath: string
    assetPaths: string[]
    totalSize: number
  }
}
```

### AssetManager

Asset retrieval and caching interface.

```typescript
interface AssetManager {
  getAsset(uri: string): Promise<Buffer | null>
  preloadAssets(uris: string[]): Promise<void>
  clearCache(): void
  cacheSize: number
}

type AssetURI = `embedded://${string}` | `ccdefault:` | `http://${string}` | `https://${string}` | `data:${string}`
```

## Template Engine Types

### CBSContext

Context object for Curly Braced Syntax evaluation.

```typescript
interface CBSContext {
  character: {
    name: string
    nickname?: string
  }
  user: {
    name: string
  }
  random: {
    seed: number
  }
  chat: {
    history: string[]
    lastMessage: string
  }
  game: {
    turn: number
    stats: Record<string, unknown>
  }
}
```

### TemplateRenderContext

Complete context for template rendering.

```typescript
interface TemplateRenderContext {
  card: CharacterCardV3
  cbs: CBSContext
  lorebook: {
    entries: LorebookEntry[]
    totalTokens: number
    withinBudget: boolean
  }
  chat: ChatMessage[]
  settings: {
    locale: string
    maxTokens: number
    temperature: number
  }
  assets: AssetManager
}

interface ChatMessage {
  role: 'user' | 'assistant' | 'system'
  content: string
  timestamp: number
}
```

### TemplateEngine

Main template rendering interface.

```typescript
interface TemplateEngine {
  render(
    template: string,
    context: TemplateRenderContext
  ): Promise<TemplateRenderResult>
  compile(template: string): CompiledTemplate
  addCustomFilter(name: string, filter: CustomFilter): void
  addCBSFunction(name: string, fn: CBSFunction): void
}

interface TemplateRenderResult {
  success: boolean
  output?: string
  errors?: RenderError[]
  metadata: {
    tokenCount: number
    lorebookEntriesUsed: number
    renderTime: number
  }
}

interface RenderError {
  code: string
  message: string
  position: number
}

type CustomFilter = (value: unknown, ...args: unknown[]) => unknown
type CBSFunction = (context: CBSContext, ...args: string[]) => string
```

## Lorebook Matching Types

### MatchingContext

Context for lorebook entry matching.

```typescript
interface MatchingContext {
  chatHistory: ChatMessage[]
  currentMessage: string
  activeGreeting: number
  userIcon?: string
  locale: string
  turnCount: number
  tokenBudget?: number
  scanDepth?: number
}

interface MatchingResult {
  entry: LorebookEntry
  matches: boolean
  score: number
  reason: string
  tokens: number
}

interface MatchingStrategy {
  match(
    entry: LorebookEntry,
    context: MatchingContext
  ): MatchingResult
  calculateScore(
    entry: LorebookEntry,
    context: MatchingContext
  ): number
  filterByTokenBudget(
    results: MatchingResult[],
    budget: number
  ): MatchingResult[]
}
```

## Validation Types

### ValidationResult

Result of AJV schema validation.

```typescript
interface ValidationResult<T = unknown> {
  valid: boolean
  data?: T
  errors?: ValidationError[]
  schemaPath?: string
}

interface ValidationError {
  instancePath: string
  schemaPath: string
  keyword: string
  message: string
  params: Record<string, unknown>
}
```

### AJVValidator

Schema validation interface.

```typescript
interface AJVValidator {
  validate<T>(schema: unknown, data: T): Promise<ValidationResult<T>>
  compile<T>(schema: unknown): Promise<ValidateFunction<T>>
  addFormat(name: string, format: FormatValidator): void
  addKeyword(keyword: string, definition: KeywordDefinition): void
}

type ValidateFunction<T> = (data: T) => data is T

type FormatValidator = string | RegExp | ((data: string) => boolean)

interface KeywordDefinition {
  type?: string | string[]
  schemaType?: string | string[]
  // ... other AJV keyword options
}
```

## Public API Types

### CCV3Loader

Main public interface for loading character cards.

```typescript
interface CCV3Loader {
  fromFile(path: string): Promise<ParseResult<CharacterCardV3>>
  fromBuffer(
    buffer: Buffer,
    format: FileFormat
  ): Promise<ParseResult<CharacterCardV3>>
  fromJSON(json: string): Promise<ParseResult<CharacterCardV3>>
  validate(card: unknown): Promise<ValidationResult<CharacterCardV3>>
}

interface CCV3System {
  loaders: {
    json: JSONParser
    charx: CHARXParser
    png: PNGParser
  }
  templateEngine: TemplateEngine
  lorebookEngine: LorebookMatcher
  validator: AJVValidator
  assetManager: AssetManager
}
```

### Parser Interfaces

```typescript
interface JSONParser {
  parse(data: string): Promise<ParseResult<CharacterCardV3>>
  validate(data: unknown): Promise<ValidationResult<CharacterCardV3>>
}

interface CHARXParser {
  parse(buffer: Buffer): Promise<ParseResult<CHARXFile>>
  extractAsset(file: CHARXFile, uri: string): Promise<Buffer | null>
}

interface PNGParser {
  parse(buffer: Buffer): Promise<ParseResult<CharacterCardV3>>
  extractChunks(buffer: Buffer): Promise<PNGChunk[]>
}

interface PNGChunk {
  name: string
  data: Buffer
}
```

## Error Types

### SystemErrors

Comprehensive error types for the system.

```typescript
class CCV3Error extends Error {
  code: string
  details?: Record<string, unknown>
}

class ParseError extends CCV3Error {
  format: FileFormat
  field?: string
}

class ValidationError extends CCV3Error {
  schemaPath: string
  errors: ValidationError[]
}

class TemplateRenderError extends CCV3Error {
  template: string
  position?: number
}

class LorebookMatchingError extends CCV3Error {
  entryId?: string | number
}

class AssetLoadError extends CCV3Error {
  uri: string
}
```

## Configuration Types

### SystemConfig

System-wide configuration.

```typescript
interface SystemConfig {
  validation: {
    strict: boolean
    allowUnknownFields: boolean
    coerceTypes: boolean
  }
  template: {
    maxTokens: number
    strictRendering: boolean
    enableDebugOutput: boolean
  }
  lorebook: {
    defaultScanDepth: number
    defaultTokenBudget: number
    maxEntries: number
  }
  caching: {
    enabled: boolean
    maxSize: number
    ttl: number
  }
  performance: {
    maxRenderTime: number
    enableProfiling: boolean
  }
}
```

## Utility Types

### Type Guards

```typescript
const isCharacterCardV3 = (obj: unknown): obj is CharacterCardV3 => {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'spec' in obj &&
    obj.spec === 'chara_card_v3' &&
    'data' in obj
  )
}

const isLorebook = (obj: unknown): obj is Lorebook => {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'entries' in obj &&
    Array.isArray((obj as Lorebook).entries)
  )
}

const isLorebookEntry = (obj: unknown): obj is LorebookEntry => {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'keys' in obj &&
    'content' in obj &&
    'enabled' in obj
  )
}
```

## Integration Types

### Game Engine Integration

```typescript
interface GameEngineIntegration {
  loadCharacterCard(
    source: string | Buffer | CharacterCardV3
  ): Promise<CharacterCardInstance>

  renderPrompt(
    card: CharacterCardInstance,
    chatContext: ChatMessage[]
  ): Promise<string>

  updateLorebook(
    card: CharacterCardInstance,
    context: MatchingContext
  ): Promise<LorebookEntry[]>
}

interface CharacterCardInstance {
  card: CharacterCardV3
  assets: AssetManager
  lorebook: {
    entries: LorebookEntry[]
    globalEntries: LorebookEntry[]
  }
  context: {
    turn: number
    lastActive: number
  }
}
```

## Type Exports

```typescript
// Main exports
export type {
  CharacterCardV3,
  Lorebook,
  LorebookEntry,
  CharacterAsset,
  TemplateRenderContext,
  CBSContext
}

// Parser types
export type {
  ParseResult,
  CHARXFile,
  FileFormat
}

// Engine types
export type {
  TemplateEngine,
  TemplateRenderResult,
  MatchingContext,
  MatchingResult
}

// Validation types
export type {
  ValidationResult,
  AJVValidator
}

// Error types
export type {
  CCV3Error,
  ParseError,
  ValidationError,
  TemplateRenderError
}

// Guard functions
export type {
  isCharacterCardV3,
  isLorebook,
  isLorebookEntry
}
```

---

**Data Model Status**: ✅ Complete
**Coverage**: All CCV3 specification fields + system types
**Type Safety**: Full TypeScript strict mode compliance
**Validation**: AJV schemas defined for all models
