/**
 * CCV3 Character Card Type Definitions
 * Based on CCV3 specification: https://github.com/kwaroran/ccardlib
 */

// ============================================================================
// Core CCV3 Types
// ============================================================================

export interface CharacterCardV3 {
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

    // Additional CCV3 fields (from Tavern card format)
    avatar?: string
    image?: string
    chat?: string
    spec_version_name?: string
    talkativeness?: number
    fav?: boolean
  }
}

export type AssetType =
  | 'icon'
  | 'background'
  | 'user_icon'
  | 'emotion'
  | `x_${string}` // Custom types must start with x_

export interface CharacterAsset {
  type: AssetType
  uri: string
  name: string
  ext: string
}

export interface Lorebook {
  name?: string
  description?: string
  scan_depth?: number
  token_budget?: number
  recursive_scanning?: boolean
  extensions: Record<string, unknown>
  entries: LorebookEntry[]
}

/**
 * Character Book - Lorebook embedded within a character card
 * This is an alias for Lorebook to provide semantic clarity
 */
export type CharacterBook = Lorebook

export interface LorebookEntry {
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

export type LorebookPosition = 'before_char' | 'after_char'

// ============================================================================
// Parser Types
// ============================================================================

export type FileFormat = 'json' | 'charx' | 'png'

export interface ParseMetadata {
  fileSize?: number
  parsingTime?: number
  version?: string
  encoding?: string
}

export interface ParseResult<T = CharacterCardV3> {
  success: boolean
  data?: T
  format: FileFormat
  metadata?: ParseMetadata
  errors?: ParseError[]
  warnings?: ParseWarning[]
}

export interface ParseError {
  code: string
  message: string
  field?: string
  value?: unknown
}

export interface ParseWarning {
  code: string
  message: string
  field?: string
}

export interface CHARXFile {
  card: CharacterCardV3
  assets: Map<string, Buffer>
  metadata: CHARXFileMetadata
}

// ============================================================================
// Template Engine Types
// ============================================================================

export interface CBSContext {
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

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system'
  content: string
  timestamp: number
}

export interface TemplateRenderContext {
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

export interface TemplateRenderResult {
  success: boolean
  output?: string
  errors?: RenderError[]
  metadata: {
    tokenCount: number
    lorebookEntriesUsed: number
    renderTime: number
  }
}

export interface RenderError {
  code: string
  message: string
  position: number
}

export type CustomFilter = (value: unknown, ...args: unknown[]) => unknown
export type CBSFunction = (context: CBSContext, ...args: string[]) => string

// ============================================================================
// Lorebook Matching Types
// ============================================================================

export interface MatchingContext {
  chatHistory: ChatMessage[]
  currentMessage: string
  activeGreeting: number
  userIcon?: string
  locale: string
  turnCount: number
  tokenBudget?: number
  scanDepth?: number
}

export interface MatchingResult {
  entry: LorebookEntry
  matches: boolean
  score: number
  reason: string
  tokens: number
}

export interface MatchingStrategy {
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

// ============================================================================
// Validation Types
// ============================================================================

export interface ValidationResult<T = unknown> {
  valid: boolean
  data?: T
  errors?: ValidationError[]
  schemaPath?: string
}

export interface ValidationError {
  instancePath: string
  schemaPath: string
  keyword: string
  message: string
  params: Record<string, unknown>
}

export type ValidateFunction<T> = (data: T) => data is T
export type FormatValidator = string | RegExp | ((data: string) => boolean)

export interface KeywordDefinition {
  type?: string | string[]
  schemaType?: string | string[]
  // ... other AJV keyword options
}

export interface AJVValidator {
  validate<T>(schema: unknown, data: T): Promise<ValidationResult<T>>
  compile<T>(schema: unknown): Promise<ValidateFunction<T>>
  addFormat(name: string, format: FormatValidator): void
  addKeyword(keyword: string, definition: KeywordDefinition): void
}

// ============================================================================
// Asset Management Types
// ============================================================================

export type AssetURI =
  | `embedded://${string}`
  | `ccdefault:`
  | `http://${string}`
  | `https://${string}`
  | `data:${string}`

export interface AssetManager {
  getAsset(uri: string): Promise<Buffer | null>
  preloadAssets(uris: string[]): Promise<void>
  clearCache(): void
  cacheSize: number
}

// ============================================================================
// Parser Interfaces
// ============================================================================

export interface Parser<T = unknown> {
  parse(input: ParserInput): Promise<ParseResult<T>>
  validate(data: unknown): Promise<ValidationResult<T>>
  getSupportedFormats(): FileFormat[]
  detectFormat(filename: string): FileFormat | null
}

export type ParserInput = string | Buffer | object

export interface JSONParser extends Parser<CharacterCardV3> {
  parseJSON(jsonString: string): Promise<ParseResult<CharacterCardV3>>
  parseObject(obj: unknown): Promise<ParseResult<CharacterCardV3>>
  validateJSON(data: unknown): Promise<ValidationResult<CharacterCardV3>>
}

export interface CHARXParser extends Parser<CHARXFile> {
  parseCHARX(buffer: Buffer): Promise<ParseResult<CHARXFile>>
  extractAsset(file: CHARXFile, uri: string): Promise<Buffer | null>
  listAssets(file: CHARXFile): Promise<string[]>
  validateStructure(buffer: Buffer): Promise<ValidationResult<CHARXFile>>
  getFileInfo(file: CHARXFile): CHARXFileInfo
}

export interface CHARXFileMetadata {
  cardPath: string
  assetPaths: string[]
  totalSize: number
  compressionUsed?: string
  entriesCount: number
}

export interface CHARXFileInfo {
  name: string
  size: number
  lastModified: Date
  isDirectory: boolean
}

export interface PNGParser extends Parser<CharacterCardV3> {
  parsePNG(buffer: Buffer): Promise<ParseResult<CharacterCardV3>>
  extractChunks(buffer: Buffer): Promise<PNGTextChunk[]>
  extractCCV3FromChunk(chunk: PNGTextChunk): CharacterCardV3 | null
  hasCCV3Data(buffer: Buffer): Promise<boolean>
  extractAssets(buffer: Buffer): Promise<Map<string, Buffer>>
}

export interface PNGChunk {
  name: string
  data: Buffer
}

export interface PNGTextChunk extends PNGChunk {
  keyword: string
  text: string
  compression: number
}

export interface ParserFactory {
  createParser(format: FileFormat): Parser
  createUniversalParser(): UniversalParser
  getParserForFile(filename: string): Parser | null
}

export interface UniversalParser {
  parse(input: ParserInput, filename?: string): Promise<ParseResult<CharacterCardV3>>
  detectFormat(input: ParserInput, filename?: string): FileFormat
}

// ============================================================================
// Integration Types
// ============================================================================

export interface CharacterCardInstance {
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

// ============================================================================
// Type Guards
// ============================================================================

export const isCharacterCardV3 = (obj: unknown): obj is CharacterCardV3 => {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'spec' in obj &&
    obj.spec === 'chara_card_v3' &&
    'data' in obj
  )
}

export const isLorebook = (obj: unknown): obj is Lorebook => {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'entries' in obj &&
    Array.isArray((obj as Lorebook).entries)
  )
}

export const isLorebookEntry = (obj: unknown): obj is LorebookEntry => {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'keys' in obj &&
    'content' in obj &&
    'enabled' in obj
  )
}

// ============================================================================
// Character Book Management Types
// ============================================================================

export interface CharacterBookRegistry {
  registerCharacterBook(characterId: string, book: CharacterBook): void
  unregisterCharacterBook(characterId: string): void
  getCharacterBook(characterId: string): CharacterBook | undefined
  listCharacterBooks(): string[]
  clearRegistry(): void
  getBookCount(): number
}

export interface GlobalLorebookManager {
  addGlobalEntry(entry: LorebookEntry): void
  removeGlobalEntry(id: string | number): void
  getGlobalEntries(): LorebookEntry[]
  clearGlobalEntries(): void
  getGlobalEntryCount(): number
  hasEntry(id: string | number): boolean
}

export interface CharacterBookLifecycle {
  loadBook(characterId: string, card: CharacterCardV3): Promise<CharacterBook>
  unloadBook(characterId: string): void
  updateBook(characterId: string, updates: Partial<CharacterBook>): void
  reloadBook(characterId: string, card: CharacterCardV3): Promise<CharacterBook>
  isBookLoaded(characterId: string): boolean
  getLoadedBooks(): string[]
}

export interface CharacterBookMemoryStats {
  totalBooks: number
  totalEntries: number
  totalTokens: number
  memoryUsageBytes: number
  bookDetails: Array<{
    characterId: string
    entryCount: number
    tokenCount: number
    memoryBytes: number
    lastAccessed: number
  }>
}

export interface CharacterBookMemoryManager {
  getMemoryStats(): CharacterBookMemoryStats
  setMemoryLimit(bytes: number): void
  cleanupUnusedBooks(maxAgeMs?: number): void
  getMemoryLimit(): number
  isUnderMemoryLimit(): boolean
  forceCleanup(): void
}

// ============================================================================
// Constants
// ============================================================================

export const DEFAULT_CHARACTER_BOOK_SCAN_DEPTH = 10
export const DEFAULT_CHARACTER_BOOK_TOKEN_BUDGET = 2000
export const DEFAULT_CHARACTER_BOOK_MEMORY_LIMIT = 50 * 1024 * 1024 // 50MB
export const DEFAULT_CHARACTER_BOOK_CLEANUP_AGE = 30 * 60 * 1000 // 30 minutes

// ============================================================================
// Re-exports from lorebook module
// ============================================================================

export type {
  LorebookUpdateResult,
  DecoratorExtractionResult,
  DecoratorMap,
} from '../lorebook/types'

// Re-export MatchingContext and MatchingResult from lorebook module
export type {
  MatchingContext as LorebookMatchingContext,
  MatchingResult as LorebookMatchingResult,
} from '../lorebook/types'

