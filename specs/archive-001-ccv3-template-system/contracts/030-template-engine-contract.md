# Template Engine Contract

**Version**: 1.0.0
**Status**: Phase 1 - Design
**Last Updated**: 2025-11-06

## Overview

The Template Engine contract defines interfaces for rendering Nunjucks templates with CCV3-specific features including CBS (Curly Braced Syntaxes) and lorebook integration.

## Main Interface: TemplateEngine

```typescript
interface TemplateEngine {
  /**
   * Render template with context
   * @param template - Template string
   * @param context - Render context
   * @returns Promise resolving to TemplateRenderResult
   */
  render(
    template: string,
    context: TemplateRenderContext
  ): Promise<TemplateRenderResult>

  /**
   * Compile template for repeated use
   * @param template - Template string
   * @returns Promise resolving to CompiledTemplate
   */
  compile(template: string): Promise<CompiledTemplate>

  /**
   * Render compiled template
   * @param compiled - Compiled template
   * @param context - Render context
   * @returns Promise resolving to TemplateRenderResult
   */
  renderCompiled(
    compiled: CompiledTemplate,
    context: TemplateRenderContext
  ): Promise<TemplateRenderResult>

  /**
   * Add custom filter
   * @param name - Filter name
   * @param filter - Filter function
   */
  addFilter(name: string, filter: CustomFilter): void

  /**
   * Add CBS function
   * @param name - Function name
   * @param fn - CBS function
   */
  addCBSFunction(name: string, fn: CBSFunction): void

  /**
   * Get registered filters
   * @returns Map of filter names to functions
   */
  getFilters(): Map<string, CustomFilter>

  /**
   * Get registered CBS functions
   * @returns Map of function names to functions
   */
  getCBSFunctions(): Map<string, CBSFunction>

  /**
   * Preprocess template to handle CBS
   * @param template - Raw template
   * @returns Processed template
   */
  preprocessCBS(template: string): string

  /**
   * Validate template syntax
   * @param template - Template to validate
   * @returns Validation result
   */
  validateTemplate(template: string): TemplateValidationResult

  /**
   * Get template metadata
   * @param template - Template string
   * @returns Template metadata
   */
  getTemplateMetadata(template: string): TemplateMetadata
}
```

## Result Types

```typescript
interface TemplateRenderResult {
  success: boolean
  output?: string
  errors?: RenderError[]
  warnings?: RenderWarning[]
  metadata?: RenderMetadata
}

interface RenderError {
  code: RenderErrorCode
  message: string
  position: number
  line?: number
  column?: number
  context?: string
}

type RenderErrorCode =
  | 'SYNTAX_ERROR'
  | 'CBS_INVALID_SYNTAX'
  | 'CBS_UNDEFINED_FUNCTION'
  | 'CBS_EXECUTION_ERROR'
  | 'CONTEXT_MISSING_FIELD'
  | 'LOREBOOK_MATCHING_FAILED'
  | 'TEMPLATE_TOO_LARGE'
  | 'RENDER_TIMEOUT'
  | 'UNKNOWN_ERROR'

interface RenderWarning {
  code: RenderWarningCode
  message: string
  position?: number
}

type RenderWarningCode =
  | 'UNUSED_CBS_FUNCTION'
  | 'DEPRECATED_SYNTAX'
  | 'LARGE_TEMPLATE'
  | 'MANY_VARIABLES'

interface RenderMetadata {
  tokenCount: number
  lorebookEntriesUsed: number
  renderTime: number
  templateSize: number
  cbsFunctionsUsed: string[]
  filtersUsed: string[]
}

interface CompiledTemplate {
  id: string
  source: string
  compiled: unknown // Nunjucks compiled template
  metadata: TemplateMetadata
}

interface TemplateMetadata {
  variableCount: number
  filterCount: number
  cbsFunctionCount: number
  estimatedTokens: number
  complexity: 'simple' | 'moderate' | 'complex'
  usesLorebook: boolean
  usesCBS: boolean
}

interface TemplateValidationResult {
  valid: boolean
  errors?: SyntaxError[]
  warnings?: SyntaxWarning[]
}

interface SyntaxError {
  line: number
  column: number
  message: string
  code: string
}

interface SyntaxWarning {
  line: number
  column: number
  message: string
  code: string
}
```

## Context Types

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
  settings: RenderSettings
  assets: AssetManager
}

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

interface RenderSettings {
  locale: string
  maxTokens: number
  temperature: number
  timeZone: string
  enableDebug: boolean
}

interface ChatMessage {
  role: 'user' | 'assistant' | 'system'
  content: string
  timestamp: number
}
```

## CBS Function Types

```typescript
type CustomFilter = (value: unknown, ...args: unknown[]) => unknown

type CBSFunction = (context: CBSContext, ...args: string[]) => string

/**
 * Built-in CBS functions that must be implemented
 */
interface CBSFunctions {
  /**
   * {{char}} - Character name or nickname
   * @param context - CBS context
   * @returns Character display name
   */
  char(context: CBSContext): string

  /**
   * {{user}} - User display name
   * @param context - CBS context
   * @returns User name
   */
  user(context: CBSContext): string

  /**
   * {{random:A,B,C}} - Random selection
   * @param context - CBS context
   * @param values - Comma-separated values
   * @returns Random value
   */
  random(context: CBSContext, values: string): string

  /**
   * {{pick:A,B,C}} - Deterministic random
   * @param context - CBS context
   * @param values - Comma-separated values
   * @returns Deterministically selected value
   */
  pick(context: CBSContext, values: string): string

  /**
   * {{roll:N}} or {{roll:dN}} - Random number 1-N
   * @param context - CBS context
   * @param sides - Number of sides (e.g., "6" or "d6")
   * @returns Random number
   */
  roll(context: CBSContext, sides: string): string

  /**
   * {{// comment}} - Hidden comment
   * @param context - CBS context
   * @param text - Comment text
   * @returns Empty string
   */
  comment(context: CBSContext, text: string): string

  /**
   * {{hidden_key:A}} - Hidden key for lorebook
   * @param context - CBS context
   * @param key - Key text
   * @returns Empty string (used for matching)
   */
  hiddenKey(context: CBSContext, key: string): string

  /**
   * {{comment: A}} - Inline comment
   * @param context - CBS context
   * @param text - Comment text
   * @returns Empty string
   */
  inlineComment(context: CBSContext, text: string): string

  /**
   * {{reverse:A}} - Reverse string
   * @param context - CBS context
   * @param text - Text to reverse
   * @returns Reversed text
   */
  reverse(context: CBSContext, text: string): string
}
```

## Template Engine Configuration

```typescript
interface TemplateEngineConfig {
  // Nunjucks options
  autoescape: boolean
  throwOnUndefined: boolean
  trimBlocks: boolean
  lstripBlocks: boolean

  // CBS options
  cbsEnabled: boolean
  cbsCaseSensitive: boolean
  cbsEscapeCommas: boolean

  // Performance options
  maxTemplateSize: number
  maxRenderTime: number
  enableProfiling: boolean
  enableCaching: boolean

  // Lorebook integration
  integrateLorebook: boolean
  defaultTokenBudget: number
  preserveContentOrder: boolean

  // Debug options
  enableDebugOutput: boolean
  verboseErrors: boolean
  logLevel: 'error' | 'warn' | 'info' | 'debug'
}
```

## CBS Parser

```typescript
interface CBSParser {
  /**
   * Parse CBS expressions from template
   * @param template - Template string
   * @returns Array of CBS expressions
   */
  parseExpressions(template: string): CBSExpression[]

  /**
   * Replace CBS expressions with Nunjucks
   * @param template - Template with CBS
   * @returns Template with CBS replaced
   */
  replaceWithNunjucks(template: string): string

  /**
   * Validate CBS syntax
   * @param expression - CBS expression
   * @returns Validation result
   */
  validate(expression: string): CBSValidationResult

  /**
   * Extract CBS functions used
   * @param template - Template string
   * @returns Set of function names
   */
  extractFunctions(template: string): Set<string>
}

interface CBSExpression {
  fullMatch: string
  functionName: string
  arguments: string[]
  position: {
    start: number
    end: number
  }
}

interface CBSValidationResult {
  valid: boolean
  errors?: CBSError[]
  warnings?: CBSWarning[]
}

interface CBSError {
  position: number
  message: string
  code: string
  expression: string
}

interface CBSWarning {
  position: number
  message: string
  code: string
  suggestion?: string
}
```

## Lorebook Integration

```typescript
interface LorebookIntegration {
  /**
   * Inject matching lorebook entries
   * @param context - Render context
   * @returns Modified context with lorebook entries
   */
  injectLorebookEntries(
    context: TemplateRenderContext
  ): Promise<TemplateRenderContext>

  /**
   * Apply content ordering
   * @param entries - Lorebook entries
   * @returns Ordered entries
   */
  orderLorebookEntries(entries: LorebookEntry[]): LorebookEntry[]

  /**
   * Apply token budget
   * @param entries - Lorebook entries
   * @param budget - Token budget
   * @returns Filtered entries
   */
  applyTokenBudget(
    entries: LorebookEntry[],
    budget: number
  ): { entries: LorebookEntry[]; totalTokens: number }

  /**
   * Format lorebook content for template
   * @param entries - Lorebook entries
   * @param format - Output format
   * @returns Formatted content
   */
  formatLorebookContent(
    entries: LorebookEntry[],
    format: 'text' | 'json' | 'yaml'
  ): string
}
```

## Error Specifications

### Rendering Errors

```typescript
// SYNTAX_ERROR
{
  code: 'SYNTAX_ERROR',
  message: 'Template syntax error at position 42',
  position: 42,
  line: 3,
  column: 7,
  context: '...{{ invalid {{ syntax } ...'
}

// CBS_INVALID_SYNTAX
{
  code: 'CBS_INVALID_SYNTAX',
  message: 'Invalid CBS syntax: {{random}}',
  position: 100,
  context: '{{random}}',
  suggestions: ['Use {{random:A,B,C}}']
}

// CBS_UNDEFINED_FUNCTION
{
  code: 'CBS_UNDEFINED_FUNCTION',
  message: 'Undefined CBS function: {{undefined_func}}',
  position: 200,
  functionName: 'undefined_func'
}

// CONTEXT_MISSING_FIELD
{
  code: 'CONTEXT_MISSING_FIELD',
  message: 'Context missing required field: character.nickname',
  field: 'character.nickname'
}
```

## Testing Requirements

Template engine must pass:

1. **Basic rendering**:
   - Simple templates
   - Variable substitution
   - Filter usage
   - Control structures (if/for)

2. **CBS rendering**:
   - All built-in CBS functions
   - Custom CBS functions
   - Argument parsing
   - Edge cases (empty args, special chars)

3. **Lorebook integration**:
   - Entry matching
   - Token budget enforcement
   - Content ordering
   - Decorator processing

4. **Error handling**:
   - Syntax errors
   - Runtime errors
   - Context errors
   - Timeout handling

5. **Performance**:
   - Large templates
   - Complex CBS usage
   - Many lorebook entries
   - Compilation speed

## Implementation Status

- [x] Contract defined
- [ ] Implementation
- [ ] Tests written
- [ ] Validated
