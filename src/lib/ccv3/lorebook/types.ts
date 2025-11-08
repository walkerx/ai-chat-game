/**
 * Lorebook Module Type Definitions
 * 
 * Defines all types for the lorebook matching and decorator system.
 * These types support dynamic lorebook entry management with full CCV3 decorator support.
 */

import type { ChatMessage } from '../types/character-card'

// ============================================================================
// Core Lorebook Types
// ============================================================================

/**
 * Lorebook Entry - Individual lore entry with matching rules and decorators
 */
export interface LorebookEntry {
  // Core fields from CCV3 spec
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

  // Runtime fields (not in spec, used by matching engine)
  _lastMatched?: number
  _matchCount?: number
  _decorators?: DecoratorMap
}

/**
 * Position for lorebook entry insertion
 */
export type LorebookPosition = 'before_char' | 'after_char'

/**
 * Lorebook Decorator - Parsed decorator metadata from @@ decorator syntax
 */
export interface LorebookDecorator {
  name: string
  value?: string | number | boolean | string[]
  fallback?: boolean
  lineNumber?: number
}

/**
 * Decorator Map - Collection of decorators for a lorebook entry
 */
export type DecoratorMap = Map<string, LorebookDecorator>

/**
 * Matching Context - Context for lorebook entry matching
 */
export interface MatchingContext {
  chatHistory: ChatMessage[]
  currentMessage: string
  activeGreeting: number
  userIcon?: string
  locale: string
  turnCount: number
  tokenBudget?: number
  scanDepth?: number
  recursiveScanning?: boolean
}

/**
 * Matching Result - Result of matching a lorebook entry
 */
export interface MatchingResult {
  entry: LorebookEntry
  matches: boolean
  score: number
  reason: string
  tokens: number
  position?: LorebookPosition
  decorators?: DecoratorMap
}

/**
 * Matching Strategy - Interface for lorebook matching algorithms
 */
export interface MatchingStrategy {
  match(
    entry: LorebookEntry,
    context: MatchingContext
  ): Promise<MatchingResult>
  
  calculateScore(
    entry: LorebookEntry,
    context: MatchingContext
  ): Promise<number>
  
  filterByTokenBudget(
    results: MatchingResult[],
    budget: number
  ): Promise<MatchingResult[]>
}

/**
 * Lorebook Matcher - Main matching engine interface
 */
export interface LorebookMatcher extends MatchingStrategy {
  addGlobalEntry(entry: LorebookEntry): void
  removeGlobalEntry(id: string | number): void
  getGlobalEntries(): LorebookEntry[]
  clearGlobalEntries(): void
}

// ============================================================================
// Decorator Parser Types
// ============================================================================

/**
 * Decorator Parser - Interface for parsing @@ decorators from lorebook content
 */
export interface DecoratorParser {
  parse(content: string): Promise<DecoratorMap>
  validateDecorator(decorator: LorebookDecorator): Promise<boolean>
  extractFromText(text: string): { content: string; decorators: DecoratorMap }
  getDecoratorNames(): string[]
  isValidDecorator(name: string): boolean
}

/**
 * Decorator Validation Rule - Rule for validating decorator values
 */
export interface DecoratorValidationRule {
  name: string
  type: 'number' | 'boolean' | 'string' | 'array'
  required?: boolean
  min?: number
  max?: number
  allowedValues?: (string | number | boolean)[]
  validate(value: unknown): boolean
}

/**
 * Decorator Extraction Result - Result of extracting decorators from text
 */
export interface DecoratorExtractionResult {
  cleanContent: string
  decorators: DecoratorMap
  errors: ParseError[]
  warnings: ParseWarning[]
}

// ============================================================================
// Token Budget Management Types
// ============================================================================

/**
 * Token Budget Calculator - Interface for calculating and managing token budgets
 */
export interface TokenBudgetCalculator {
  calculateEntryTokens(entry: LorebookEntry, context: MatchingContext): Promise<number>
  calculateTotalTokens(entries: LorebookEntry[]): Promise<number>
  fitEntriesToBudget(
    entries: MatchingResult[],
    budget: number
  ): Promise<MatchingResult[]>
  optimizeByPriority(results: MatchingResult[], budget: number): Promise<MatchingResult[]>
}

/**
 * Token Budget Strategy - Strategy for budget allocation
 */
export interface TokenBudgetStrategy {
  name: string
  fit(
    results: MatchingResult[],
    budget: number
  ): Promise<MatchingResult[]>
}

// ============================================================================
// Lorebook Update Types
// ============================================================================

/**
 * Lorebook Update Interface - Interface for updating lorebook based on context
 */
export interface LorebookUpdater {
  update(
    entries: LorebookEntry[],
    context: MatchingContext
  ): Promise<LorebookUpdateResult>
  
  updateWithStacking(
    characterBook: LorebookEntry[],
    globalEntries: LorebookEntry[],
    context: MatchingContext
  ): Promise<LorebookUpdateResult>
}

/**
 * Lorebook Update Result - Result of lorebook update operation
 */
export interface LorebookUpdateResult {
  entries: MatchingResult[]
  totalTokens: number
  withinBudget: boolean
  appliedDecorators: Map<string, DecoratorMap>
  metadata: {
    entriesMatched: number
    entriesRejected: number
    constantEntries: number
    budgetUsed: number
    budgetLimit: number
    [key: string]: unknown
  }
}

// ============================================================================
// Error Types
// ============================================================================

/**
 * Lorebook Error - Base error for lorebook operations
 */
export class LorebookError extends Error {
  code: string
  details?: Record<string, unknown>
  
  constructor(code: string, message: string, details?: Record<string, unknown>) {
    super(message)
    this.name = 'LorebookError'
    this.code = code
    this.details = details
  }
}

/**
 * Decorator Parse Error - Error parsing decorators
 */
export class DecoratorParseError extends LorebookError {
  decoratorName?: string
  lineNumber?: number
  
  constructor(
    message: string,
    decoratorName?: string,
    lineNumber?: number,
    details?: Record<string, unknown>
  ) {
    super('DECORATOR_PARSE_ERROR', message, details)
    this.name = 'DecoratorParseError'
    this.decoratorName = decoratorName
    this.lineNumber = lineNumber
  }
}

/**
 * Matching Error - Error during lorebook matching
 */
export class MatchingError extends LorebookError {
  entryId?: string | number
  
  constructor(
    message: string,
    entryId?: string | number,
    details?: Record<string, unknown>
  ) {
    super('MATCHING_ERROR', message, details)
    this.name = 'MatchingError'
    this.entryId = entryId
  }
}

/**
 * Token Budget Error - Error in token budget calculation
 */
export class TokenBudgetError extends LorebookError {
  constructor(message: string, details?: Record<string, unknown>) {
    super('TOKEN_BUDGET_ERROR', message, details)
    this.name = 'TokenBudgetError'
  }
}

// ============================================================================
// Utility Types
// ============================================================================

/**
 * Parse Error - Generic parse error
 */
export interface ParseError {
  code: string
  message: string
  field?: string
  value?: unknown
  lineNumber?: number
}

/**
 * Parse Warning - Generic parse warning
 */
export interface ParseWarning {
  code: string
  message: string
  field?: string
  lineNumber?: number
}

// ============================================================================
// Type Guards
// ============================================================================

/**
 * Type guard to check if a value is a valid LorebookEntry
 */
export function isLorebookEntry(obj: unknown): obj is LorebookEntry {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'keys' in obj &&
    'content' in obj &&
    'enabled' in obj &&
    Array.isArray((obj as LorebookEntry).keys) &&
    typeof (obj as LorebookEntry).content === 'string' &&
    typeof (obj as LorebookEntry).enabled === 'boolean'
  )
}

/**
 * Type guard to check if a value is a valid DecoratorMap
 */
export function isDecoratorMap(obj: unknown): obj is DecoratorMap {
  return obj instanceof Map
}

/**
 * Type guard to check if a value is a valid LorebookPosition
 */
export function isLorebookPosition(obj: unknown): obj is LorebookPosition {
  return obj === 'before_char' || obj === 'after_char'
}

// ============================================================================
// Constants
// ============================================================================

/**
 * Maximum number of lorebook entries to process
 */
export const MAX_LOREBOOK_ENTRIES = 1000

/**
 * Maximum token budget for lorebook entries
 */
export const MAX_TOKEN_BUDGET = 12000

/**
 * Default scan depth for lorebook matching
 */
export const DEFAULT_SCAN_DEPTH = 10

/**
 * Default token budget for lorebook entries
 */
export const DEFAULT_TOKEN_BUDGET = 2000

/**
 * Maximum number of messages to scan
 */
export const MAX_SCAN_DEPTH = 100

/**
 * Decorator names supported by CCV3
 */
export const SUPPORTED_DECORATORS = [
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
] as const

/**
 * Type for supported decorator names
 */
export type SupportedDecorator = typeof SUPPORTED_DECORATORS[number]
