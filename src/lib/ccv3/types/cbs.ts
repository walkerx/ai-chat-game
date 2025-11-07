/**
 * CBS (Curly Braced Syntaxes) Types
 *
 * Type definitions for CCV3's special template syntax features
 * including nickname placeholders, random functions, and comments
 */

import type { CharacterCardV3 } from './character-card'

// ============================================================================
// Core CBS Context
// ============================================================================

/**
 * Context data available to CBS functions during template rendering
 */
export interface CBSContext {
  /** The character card data */
  character: CharacterCardV3
  /** The user data */
  user: {
    name: string
    description?: string
  }
  /** Current turn count for deterministic random functions */
  turnCount: number
  /** Additional context variables */
  variables?: Record<string, unknown>
}

// ============================================================================
// CBS Function Result Types
// ============================================================================

/**
 * Result of rendering a CBS expression
 */
export interface CBSRenderResult {
  /** Whether the render was successful */
  success: boolean
  /** The rendered output */
  output: string
  /** Error details if render failed */
  errors?: Array<{
    code: string
    message: string
    position?: number
  }>
}

// ============================================================================
// Random Function Types
// ============================================================================

/**
 * Options for random functions
 */
export interface RandomFunctionOptions {
  /** Turn count for deterministic random */
  turnCount: number
  /** Seed for pseudo-random generation */
  seed?: number
}

/**
 * Options for dice roll functions
 */
export interface RollFunctionOptions {
  /** Number of dice to roll */
  count?: number
  /** Sides per die */
  sides: number
  /** Turn count for deterministic roll */
  turnCount: number
}

// ============================================================================
// CBS Extension Interface
// ============================================================================

/**
 * Interface for CBS extension that provides CCV3-specific template functions
 */
export interface CBSExtension {
  /**
   * Render a template string with CBS functions applied
   */
  render(template: string, context: CBSContext): Promise<CBSRenderResult>

  /**
   * Check if a template contains CBS functions
   */
  hasCBSFunctions(template: string): boolean

  /**
   * Extract CBS function calls from a template
   */
  extractFunctions(template: string): Array<{
    name: string
    args: string[]
    position: number
  }>

  /**
   * Register a custom CBS function
   */
  registerFunction(
    name: string,
    handler: (args: string[], context: CBSContext) => string | Promise<string>
  ): void
}

// ============================================================================
// Individual CBS Function Types
// ============================================================================

/**
 * Handler for a CBS function
 */
export type CBSFunctionHandler = (
  args: string[],
  context: CBSContext
) => string | Promise<string>

/**
 * Built-in CBS function names
 */
export type CBSFunctionName =
  | 'char'
  | 'user'
  | 'random'
  | 'pick'
  | 'roll'
  | 'comment'
  | 'hidden_key'
  | 'reverse'

/**
 * Configuration for CBS extension
 */
export interface CBSExtensionConfig {
  /** Enable/disable specific CBS functions */
  enabledFunctions?: CBSFunctionName[]
  /** Custom random seed for deterministic functions */
  randomSeed?: number
  /** Maximum recursion depth for nested functions */
  maxRecursionDepth?: number
  /** Whether to cache function results */
  enableCaching?: boolean
}

// ============================================================================
// Nickname Placeholder Types
// ============================================================================

/**
 * Types of nickname placeholders
 */
export type NicknamePlaceholder =
  | '{{char}}'
  | '{{user}}'
  | '{{<char>}}'
  | '{{<bot>}}'
  | '{{<character_name>}}'

/**
 * Resolved nickname information
 */
export interface NicknameResolution {
  /** The placeholder that was matched */
  placeholder: string
  /** The resolved value */
  value: string
  /** Position in template */
  position: number
}

// ============================================================================
// Comment Syntax Types
// ============================================================================

/**
 * Types of comment syntax
 */
export type CommentSyntax = '{{// comment}}' | '{{comment: text}}'

/**
 * Extracted comment information
 */
export interface ExtractedComment {
  /** The full comment text */
  text: string
  /** Position in template */
  position: number
  /** Length of comment */
  length: number
}

// ============================================================================
// Random Distribution Types
// ============================================================================

/**
 * Result of a random selection
 */
export interface RandomSelectionResult {
  /** The selected value */
  value: string
  /** Index of selected value (0-based) */
  index: number
  /** Total number of options */
  total: number
}

/**
 * Result of a dice roll
 */
export interface DiceRollResult {
  /** Individual die results */
  rolls: number[]
  /** Sum of all rolls */
  total: number
  /** Number of dice */
  count: number
  /** Number of sides per die */
  sides: number
}

// ============================================================================
// Template Processing Types
// ============================================================================

/**
 * Information about a CBS function call in a template
 */
export interface CBSFunctionCall {
  /** Function name */
  name: string
  /** Arguments as a string */
  argsString: string
  /** Parsed arguments */
  args: string[]
  /** Position in template */
  position: number
  /** End position in template */
  endPosition: number
}

/**
 * Options for template processing
 */
export interface ProcessingOptions {
  /** Whether to validate function syntax */
  validateSyntax?: boolean
  /** Whether to track processing time */
  trackTime?: boolean
  /** Whether to preserve comments */
  preserveComments?: boolean
}

// ============================================================================
// Error Types
// ============================================================================

/**
 * CBS-specific error codes
 */
export enum CBSErrorCode {
  INVALID_SYNTAX = 'CBS_INVALID_SYNTAX',
  UNKNOWN_FUNCTION = 'CBS_UNKNOWN_FUNCTION',
  INVALID_ARGUMENTS = 'CBS_INVALID_ARGUMENTS',
  RECURSION_DEPTH_EXCEEDED = 'CBS_RECURSION_DEPTH_EXCEEDED',
  FUNCTION_DISABLED = 'CBS_FUNCTION_DISABLED',
  CONTEXT_MISSING = 'CBS_CONTEXT_MISSING'
}

/**
 * CBS error with detailed information
 */
export interface CBSError {
  /** Error code */
  code: CBSErrorCode
  /** Human-readable message */
  message: string
  /** Function name if applicable */
  functionName?: string
  /** Position in template */
  position?: number
  /** Additional error context */
  context?: Record<string, unknown>
}
