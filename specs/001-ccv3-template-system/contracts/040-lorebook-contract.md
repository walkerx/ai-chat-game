# Lorebook Engine Contract

**Version**: 1.0.0
**Status**: Phase 1 - Design
**Last Updated**: 2025-11-06

## Overview

The Lorebook Engine contract defines interfaces for matching lorebook entries based on chat context and applying decorator rules.

## Main Interface: LorebookMatcher

```typescript
interface LorebookMatcher {
  /**
   * Match lorebook entries against chat context
   * @param entries - Lorebook entries to match
   * @param context - Matching context
   * @returns Promise resolving to MatchingResult
   */
  match(
    entries: LorebookEntry[],
    context: MatchingContext
  ): Promise<MatchingResult>

  /**
   * Check if entry matches context
   * @param entry - Lorebook entry
   * @param context - Matching context
   * @returns Match result
   */
  testEntry(entry: LorebookEntry, context: MatchingContext): MatchingResult

  /**
   * Apply decorators to matched entries
   * @param result - Matching result
   * @param context - Matching context
   * @returns Decorated result
   */
  applyDecorators(
    result: MatchingResult,
    context: MatchingContext
  ): Promise<DecoratedResult>

  /**
   * Parse decorators from entry content
   * @param content - Entry content
   * @returns Parsed decorators and cleaned content
   */
  parseDecorators(content: string): ParseResult

  /**
   * Calculate match score for entry
   * @param entry - Lorebook entry
   * @param context - Matching context
   * @returns Match score (0-100)
   */
  calculateScore(
    entry: LorebookEntry,
    context: MatchingContext
  ): number

  /**
   * Apply token budget to results
   * @param results - Matching results
   * @param budget - Token budget
   * @returns Filtered results
   */
  applyTokenBudget(
    results: MatchingResult[],
    budget: number
  ): MatchingResult[]

  /**
   * Order entries for injection
   * @param results - Matching results
   * @param orderBy - Ordering criteria
   * @returns Ordered results
   */
  orderResults(
    results: MatchingResult[],
    orderBy: OrderingCriteria
  ): MatchingResult[]
}
```

## Result Types

```typescript
interface MatchingResult {
  entry: LorebookEntry
  matches: boolean
  score: number
  reason: string
  matchedKeys: string[]
  matchedPosition?: number
  tokens: number
  decorators: DecoratorMap
  appliedDecorators: AppliedDecorator[]
}

interface DecoratedResult {
  result: MatchingResult
  finalContent: string
  injectionPosition: InjectionPosition
  tokenCount: number
  warnings: DecoratorWarning[]
}

interface ParseResult {
  content: string
  decorators: DecoratorMap
  decoratorLines: DecoratorLine[]
}

interface DecoratorLine {
  name: string
  value?: string | number | boolean
  lineNumber: number
  rawText: string
}

interface AppliedDecorator {
  name: string
  value?: string | number | boolean
  position: number
  effect: DecoratorEffect
}

type DecoratorEffect =
  | 'activate'
  | 'deactivate'
  | 'position'
  | 'depth'
  | 'scan_depth'
  | 'conditional'
  | 'metadata'

type InjectionPosition = 'before_char' | 'after_char' | 'inline' | 'context'
```

## Context Types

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
  recursiveEnabled: boolean
  caseSensitive: boolean
  metadata?: Record<string, unknown>
}

interface ChatMessage {
  role: 'user' | 'assistant' | 'system'
  content: string
  timestamp: number
  metadata?: {
    greetingIndex?: number
    turnNumber?: number
  }
}
```

## Decorator Types

```typescript
interface DecoratorMap extends Map<string, LorebookDecorator> {}

interface LorebookDecorator {
  name: string
  value?: string | number | boolean | string[]
  fallback: boolean
  lineNumber: number
  rawText: string
}

interface DecoratorWarning {
  code: DecoratorWarningCode
  message: string
  decorator: string
  lineNumber?: number
}

type DecoratorWarningCode =
  | 'UNKNOWN_DECORATOR'
  | 'INVALID_VALUE'
  | 'FALLBACK_NOT_USED'
  | 'DUPLICATE_DECORATOR'
  | 'IGNORED_DECORATOR'
```

## Core Decorators (from CCV3 Spec)

```typescript
interface CoreDecorators {
  /**
   * @@activate_after N - Only activate after N messages
   */
  activate_after(value: number): DecoratorRule

  /**
   * @@activate_only_after N - Same as activate_after
   */
  activate_only_after(value: number): DecoratorRule

  /**
   * @@activate_only_every N - Activate every N messages
   */
  activate_only_every(value: number): DecoratorRule

  /**
   * @@keep_activate_after_match - Keep active after first match
   */
  keep_activate_after_match(): DecoratorRule

  /**
   * @@dont_activate_after_match - Deactivate after first match
   */
  dont_activate_after_match(): DecoratorRule

  /**
   * @@depth N - Position at N messages from end
   */
  depth(value: number): DecoratorRule

  /**
   * @@instruct_depth N - Position at N tokens from end
   */
  instruct_depth(value: number): DecoratorRule

  /**
   * @@reverse_depth N - Position from start
   */
  reverse_depth(value: number): DecoratorRule

  /**
   * @@reverse_instruct_depth N - Token position from start
   */
  reverse_instruct_depth(value: number): DecoratorRule

  /**
   * @@role R - Match only messages with role R
   */
  role(value: 'assistant' | 'user' | 'system'): DecoratorRule

  /**
   * @@scan_depth N - Override scan depth
   */
  scan_depth(value: number): DecoratorRule

  /**
   * @@instruct_scan_depth N - Token-based scan depth
   */
  instruct_scan_depth(value: number): DecoratorRule

  /**
   * @@is_greeting N - Match only greeting N
   */
  is_greeting(value: number): DecoratorRule

  /**
   * @@position P - Set injection position
   */
  position(value: 'after_desc' | 'before_desc' | 'personality' | 'scenario'): DecoratorRule

  /**
   * @@ignore_on_max_context - Ignore when context full
   */
  ignore_on_max_context(): DecoratorRule

  /**
   * @@additional_keys K1,K2 - Additional required keys
   */
  additional_keys(value: string[]): DecoratorRule

  /**
   * @@exclude_keys K1,K2 - Keys that prevent match
   */
  exclude_keys(value: string[]): DecoratorRule

  /**
   * @@is_user_icon N - Match only user icon N
   */
  is_user_icon(value: string): DecoratorRule

  /**
   * @@dont_activate - Never activate
   */
  dont_activate(): DecoratorRule

  /**
   * @@activate - Always activate
   */
  activate(): DecoratorRule

  /**
   * @@disable_ui_prompt T - Disable UI prompt type T
   */
  disable_ui_prompt(value: string): DecoratorRule
}

interface DecoratorRule {
  name: string
  value?: unknown
  predicate: (context: MatchingContext, entry: LorebookEntry) => boolean
  effect: (result: MatchingResult) => void
  priority: number
}
```

## Matching Strategy

```typescript
interface MatchingStrategy {
  /**
   * Match entry against context
   * @param entry - Lorebook entry
   * @param context - Matching context
   * @returns Match result
   */
  match(entry: LorebookEntry, context: MatchingContext): MatchingResult

  /**
   * Test key matching
   * @param keys - Entry keys
   * @param context - Matching context
   * @param options - Matching options
   * @returns Match result
   */
  testKeys(
    keys: string[],
    context: MatchingContext,
    options: KeyMatchingOptions
  ): KeyMatchResult

  /**
   * Test regex pattern matching
   * @param pattern - Regex pattern
   * @param text - Text to match against
   * @param caseSensitive - Whether matching is case sensitive
   * @returns Match result
   */
  testRegex(
    pattern: string,
    text: string,
    caseSensitive: boolean
  ): RegexMatchResult

  /**
   * Apply secondary keys
   * @param entry - Lorebook entry
   * @param context - Matching context
   * @param baseResult - Base match result
   * @returns Modified match result
   */
  applySecondaryKeys(
    entry: LorebookEntry,
    context: MatchingContext,
    baseResult: MatchingResult
  ): MatchingResult

  /**
   * Apply selective matching
   * @param entry - Lorebook entry
   * @param context - Matching context
   * @param baseResult - Base match result
   * @returns Modified match result
   */
  applySelective(
    entry: LorebookEntry,
    context: MatchingContext,
    baseResult: MatchingResult
  ): MatchingResult
}

interface KeyMatchingOptions {
  scanDepth?: number
  caseSensitive?: boolean
  useRegex?: boolean
  recursiveScanning?: boolean
  tokens?: number
}

interface KeyMatchResult {
  matches: boolean
  matchedKeys: string[]
  position?: number
  reason: string
}

interface RegexMatchResult {
  matches: boolean
  match?: RegExpExecArray
  position?: number
  reason: string
}
```

## Token Budget Management

```typescript
interface TokenBudgetManager {
  /**
   * Calculate token count for entry
   * @param entry - Lorebook entry
   * @returns Estimated token count
   */
  calculateTokens(entry: LorebookEntry): number

  /**
   * Apply budget to entries
   * @param results - Matching results
   * @param budget - Token budget
   * @param strategy - Budget strategy
   * @returns Filtered results
   */
  applyBudget(
    results: MatchingResult[],
    budget: number,
    strategy: BudgetStrategy
  ): MatchingResult[]

  /**
   * Optimize entries within budget
   * @param entries - Lorebook entries
   * @param budget - Token budget
   * @returns Optimized selection
   */
  optimizeSelection(
    entries: LorebookEntry[],
    budget: number
  ): LorebookEntry[]

  /**
   * Get total token count
   * @param entries - Lorebook entries
   * @returns Total token count
   */
  getTotalTokens(entries: LorebookEntry[]): number
}

type BudgetStrategy = 'priority' | 'insertion_order' | 'score' | 'custom'

interface BudgetOptimization {
  entries: LorebookEntry[]
  totalTokens: number
  withinBudget: boolean
  removedEntries: LorebookEntry[]
  reason: string
}
```

## Error Types

```typescript
class LorebookMatchingError extends CCV3Error {
  entryId?: string | number
  entryName?: string
  context?: MatchingContext
}

class DecoratorError extends LorebookMatchingError {
  decorator: string
  value?: unknown
  lineNumber?: number
}

class TokenBudgetError extends LorebookMatchingError {
  budget: number
  actualTokens: number
  entries: LorebookEntry[]
}

class RegexMatchingError extends LorebookMatchingError {
  pattern: string
  text: string
  error: string
}
```

## Error Specifications

```typescript
// INVALID_REGEX
{
  code: 'INVALID_REGEX',
  message: 'Invalid regex pattern in keys: /invalid(/',
  entryId: 1,
  pattern: '/invalid(/'
}

// DECORATOR_UNKNOWN
{
  code: 'DECORATOR_UNKNOWN',
  message: 'Unknown decorator: @@unknown_decorator',
  decorator: '@@unknown_decorator',
  lineNumber: 5
}

// DECORATOR_INVALID_VALUE
{
  code: 'DECORATOR_INVALID_VALUE',
  message: 'Decorator @@depth requires a number, got "text"',
  decorator: '@@depth',
  value: 'text',
  expected: 'number'
}

// TOKEN_BUDGET_EXCEEDED
{
  code: 'TOKEN_BUDGET_EXCEEDED',
  message: 'Total tokens (1500) exceed budget (1000)',
  budget: 1000,
  actualTokens: 1500,
  removedEntries: [1, 2, 3]
}
```

## Configuration

```typescript
interface LorebookMatcherConfig {
  matching: {
    defaultScanDepth: number
    defaultTokenBudget: number
    maxEntries: number
    caseSensitive: boolean
    useRegex: boolean
    recursiveScanning: boolean
  }
  scoring: {
    priorityWeight: number
    insertionOrderWeight: number
    recencyWeight: number
    keyDensityWeight: number
  }
  decorators: {
    enabled: boolean
    strict: boolean
    warnOnUnknown: boolean
    maxDepth: number
  }
  performance: {
    maxMatchingTime: number
    enableCaching: boolean
    cacheSize: number
    maxEntries: number
  }
}
```

## Testing Requirements

Lorebook matcher must pass:

1. **Basic matching**:
   - String key matching
   - Regex pattern matching
   - Case sensitivity
   - Scan depth

2. **Decorator application**:
   - All core decorators
   - Fallback decorators
   - Invalid decorator handling
   - Decorator ordering

3. **Token budget**:
   - Budget calculation
   - Entry prioritization
   - Budget optimization
   - Edge cases (empty, exceed)

4. **Complex scenarios**:
   - Multiple entries
   - Overlapping keys
   - Secondary keys
   - Selective matching

5. **Error handling**:
   - Invalid regex
   - Unknown decorators
   - Token budget exceeded
   - Malformed entries

## Implementation Status

- [x] Contract defined
- [ ] Implementation
- [ ] Tests written
- [ ] Validated
