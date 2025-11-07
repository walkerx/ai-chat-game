/**
 * Template Render Context Types
 *
 * Type definitions for template engine rendering context
 * including character data, chat history, and custom variables
 */

import type { CharacterCardV3 } from './character-card'
import type { CBSContext } from './cbs'

// ============================================================================
// Core Render Context
// ============================================================================

/**
 * Template Engine Interface
 */
export interface TemplateEngine {
  /**
   * Render a template with the given context
   */
  render(
    template: string,
    context: TemplateRenderContext,
    options?: RenderOptions
  ): Promise<RenderResult>

  /**
   * Compile a template without rendering
   */
  compile(template: string): any

  /**
   * Validate template syntax
   */
  validateTemplate(template: string): void

  /**
   * Add custom filter
   */
  addFilter(name: string, filter: Function): void

  /**
   * Get cache statistics
   */
  getCacheStats(): { size: number; entries: number; hitRate: number }

  /**
   * Clear template cache
   */
  clearCache(): void

  /**
   * Preload templates
   */
  preloadTemplates(templates: Array<{ name: string; content: string }>): Promise<void>
}

/**
 * Main context object passed to template engine for rendering
 */
export interface TemplateRenderContext {
  /** The character card to render */
  character: CharacterCardV3
  /** Chat context and history */
  chat: ChatContext
  /** Custom variables for the template */
  variables?: Record<string, unknown>
  /** Template-specific options */
  options?: RenderOptions
}

// ============================================================================
// Chat Context
// ============================================================================

/**
 * Chat history and context information
 */
export interface ChatContext {
  /** User information */
  user: {
    name: string
    description?: string
    persona?: string
  }
  /** Recent messages in the conversation */
  recentMessages: Array<{
    role: 'user' | 'assistant' | 'system'
    content: string
    timestamp?: number
  }>
  /** Current turn count */
  turnCount: number
  /** Total number of messages */
  messageCount?: number
  /** Chat session metadata */
  metadata?: {
    sessionId?: string
    startedAt?: number
    lastActivityAt?: number
  }
  /** Lorebook entries injected in this turn */
  lorebookEntries?: LorebookEntry[]
  /** Global lorebook entries */
  globalLorebook?: GlobalLorebookContext
}

// ============================================================================
// Lorebook Integration
// ============================================================================

/**
 * A single lorebook entry relevant to current context
 */
export interface LorebookEntry {
  /** Entry identifier */
  id: string | number
  /** Entry keys for matching */
  keys: string[]
  /** Entry content to insert */
  content: string
  /** Priority for ordering (higher = more important) */
  priority?: number
  /** When this entry was last activated */
  lastActivatedAt?: number
  /** Whether this is a constant entry (always included) */
  constant?: boolean
  /** Whether to force insert despite other rules */
  forceInsert?: boolean
  /** Entry order for stable sorting */
  insertionOrder?: number
  /** Entry metadata */
  metadata?: Record<string, unknown>
}

/**
 * Global lorebook context
 */
export interface GlobalLorebookContext {
  /** All entries in the global lorebook */
  entries: LorebookEntry[]
  /** Active entries after matching */
  activeEntries: LorebookEntry[]
  /** Token budget for lorebook content */
  tokenBudget?: number
  /** Current token usage */
  tokensUsed?: number
}

// ============================================================================
// Template Engine Output
// ============================================================================

/**
 * Result of template rendering operation
 */
export interface RenderResult {
  /** Whether the render was successful */
  success: boolean
  /** The rendered template output */
  output: string
  /** Rendering errors if any */
  errors?: RenderError[]
  /** Performance and metadata */
  metadata?: RenderMetadata
  /** Warnings generated during rendering */
  warnings?: RenderWarning[]
}

/**
 * Error during template rendering
 */
export interface RenderError {
  /** Error code */
  code: string
  /** Human-readable error message */
  message: string
  /** Field or variable that caused the error */
  field?: string
  /** Position in template (character offset) */
  position?: number
  /** Additional error context */
  context?: Record<string, unknown>
}

/**
 * Warning during template rendering
 */
export interface RenderWarning {
  /** Warning code */
  code: string
  /** Warning message */
  message: string
  /** Field or variable related to warning */
  field?: string
  /** Position in template */
  position?: number
}

/**
 * Metadata about the render operation
 */
export interface RenderMetadata {
  /** Time taken to render (milliseconds) */
  renderTime: number
  /** Size of the template in characters */
  templateSize: number
  /** Size of the output in characters */
  outputSize: number
  /** Number of variables accessed */
  variablesAccessed?: number
  /** Number of filters applied */
  filtersApplied?: number
  /** Whether template was cached */
  cached?: boolean
  /** Cache hit or miss */
  cacheStatus?: 'hit' | 'miss' | 'disabled'
  /** Memory usage metrics */
  memoryUsage?: {
    heapUsed: number
    heapTotal: number
  }
}

// ============================================================================
// Render Options
// ============================================================================

/**
 * Options for template rendering
 */
export interface RenderOptions {
  /** Whether to enable CBS extension */
  enableCBS?: boolean
  /** Whether to enable lorebook injection */
  enableLorebook?: boolean
  /** Whether to include metadata in output */
  includeMetadata?: boolean
  /** Custom template cache key */
  cacheKey?: string
  /** Maximum render time (milliseconds) */
  maxRenderTime?: number
  /** Whether to validate template syntax */
  validateTemplate?: boolean
  /** Custom context variables */
  variables?: Record<string, unknown>
  /** Lorebook options */
  lorebookOptions?: {
    tokenBudget?: number
    scanDepth?: number
    includeConstant?: boolean
  }
  /** Logging level */
  logLevel?: 'debug' | 'info' | 'warn' | 'error'
}

// ============================================================================
// Chat History Management
// ============================================================================

/**
 * Compressed representation of chat history
 */
export interface CompressedChatHistory {
  /** Summary of older messages */
  summary: string
  /** Recent messages to keep in full */
  recentMessages: Array<{
    role: 'user' | 'assistant' | 'system'
    content: string
  }>
  /** Number of messages compressed into summary */
  messagesCompressed: number
  /** Turn when compression occurred */
  compressedAtTurn: number
}

/**
 * Chat history with compression
 */
export interface ChatHistoryWithCompression extends ChatContext {
  /** Original full history (may be truncated) */
  fullHistory?: Array<{
    role: 'user' | 'assistant' | 'system'
    content: string
    timestamp?: number
  }>
  /** Compressed history for older messages */
  compressedHistory?: CompressedChatHistory
  /** Maximum number of messages to keep uncompressed */
  maxUncompressedMessages?: number
  /** Compression strategy */
  compressionStrategy?: 'summary' | 'truncate' | 'key_points'
}

// ============================================================================
// User and Character Data Helpers
// ============================================================================

/**
 * Normalized user data for templates
 */
export interface TemplateUserData {
  /** User name */
  name: string
  /** User description */
  description: string
  /** User persona/settings */
  persona?: string
  /** Custom user variables */
  variables?: Record<string, unknown>
}

/**
 * Normalized character data for templates
 */
export interface TemplateCharacterData {
  /** Character name */
  name: string
  /** Character description */
  description: string
  /** Character personality */
  personality: string
  /** Scenario/context */
  scenario: string
  /** First message */
  first_mes?: string
  /** Message example */
  mes_example?: string
  /** Alternate greetings */
  alternate_greetings?: string[]
  /** Creator information */
  creator?: string
  /** Character version */
  character_version?: string
  /** Extensions/custom fields */
  extensions?: Record<string, unknown>
  /** Avatar image data */
  avatar?: string
  /** Main image data */
  image?: string
  /** Chat image data */
  chat?: string
}

// ============================================================================
// Template Variable Accessor
// ============================================================================

/**
 * Helper for accessing variables in template context
 */
export interface TemplateVariableAccessor {
  /** Get a variable by path (e.g., 'user.name', 'character.data.name') */
  get(path: string): unknown
  /** Set a variable by path */
  set(path: string, value: unknown): void
  /** Check if a variable exists */
  has(path: string): boolean
  /** Get all variables as plain object */
  toObject(): Record<string, unknown>
}

// ============================================================================
// CBS Context Conversion
// ============================================================================

/**
 * Convert TemplateRenderContext to CBSContext
 */
export interface CBSContextConverter {
  /** Convert to CBS context */
  toCBSContext(context: TemplateRenderContext): CBSContext
  /** Extract user data */
  extractUser(chat: ChatContext): {
    name: string
    description?: string
  }
  /** Extract character data */
  extractCharacter(character: CharacterCardV3): CharacterCardV3
}
