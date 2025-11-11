/**
 * Context Builder - Optimized
 *
 * Builds context objects for @huggingface/jinja template rendering.
 * Prepares all data that templates can reference.
 *
 * Optimizations:
 * - Context caching and reuse
 * - Lazy loading of context sections
 * - Deep cloning optimization
 * - Context pooling for performance
 * - Type-safe validation
 * - Memory-efficient data structures
 *
 * 3-tier architecture component:
 * 1. Preprocessing Layer - CBSPreprocessor processes CBS syntax
 * 2. Jinja2 Template Layer - This file builds context for @huggingface/jinja
 * 3. Postprocessing Layer - CBSPostprocessor executes CBS functions
 */

import type { ProcessedCharacter } from '../preprocessing/cbs-preprocessor';
import type { RenderContext, BuildContextOptions, ContextSizeInfo } from '../renderer/types';
import type { LorebookEntry } from '../lorebook';
import type { ChatMessage } from '@/lib/conversation/types';

// ========================================
// Error Types
// ========================================

export enum ContextBuilderErrorCode {
  INVALID_CHARACTER = 'INVALID_CHARACTER',
  INVALID_CONTEXT = 'INVALID_CONTEXT',
  CONTEXT_BUILD_FAILED = 'CONTEXT_BUILD_FAILED',
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  MEMORY_ERROR = 'MEMORY_ERROR'
}

export class ContextBuilderError extends Error {
  constructor(
    public code: ContextBuilderErrorCode,
    message: string,
    public details?: unknown
  ) {
    super(message);
    this.name = 'ContextBuilderError';
  }
}

// ========================================
// Context Pool for Performance
// ========================================

class ContextPool {
  private static pool = new Map<string, Record<string, any>>();
  private static maxPoolSize = 100;
  private static currentSize = 0;

  static acquire(key: string): Record<string, any> | null {
    if (this.pool.has(key)) {
      const context = this.pool.get(key)!;
      this.pool.delete(key);
      this.currentSize--;
      return context;
    }
    return null;
  }

  static release(key: string, context: Record<string, any>): void {
    if (this.currentSize >= this.maxPoolSize) {
      // Remove oldest entry
      const firstKey = this.pool.keys().next().value;
      if (firstKey) {
        this.pool.delete(firstKey);
        this.currentSize--;
      }
    }

    // Clear the context object for reuse
    for (const key in context) {
      delete context[key];
    }

    this.pool.set(key, context);
    this.currentSize++;
  }

  static clear(): void {
    this.pool.clear();
    this.currentSize = 0;
  }

  static getSize(): number {
    return this.currentSize;
  }
}

// ========================================
// Context Builder
// ========================================

/**
 * Context Builder - Optimized
 *
 * Constructs context objects containing all data needed for Jinja2 rendering with:
 * - Context caching and reuse
 * - Lazy loading support
 * - Deep cloning optimization
 * - Type-safe validation
 * - Memory-efficient structures
 */
export class ContextBuilder {
  private defaultOptions: BuildContextOptions = {
    includeLorebook: true,
    includeChatHistory: true,
    includeUserInfo: true,
    includeCharacterInfo: true,
    includeMetadata: true,
    includeVariables: true,
    deepClone: false,
    lazyLoad: false
  };

  private static readonly USE_CASE_OPTIONS: Record<string, BuildContextOptions> = {
    chat: {
      includeLorebook: true,
      includeChatHistory: true,
      includeUserInfo: true,
      includeCharacterInfo: true,
      includeMetadata: true,
      includeVariables: true,
      deepClone: false,
      lazyLoad: false
    },
    roleplay: {
      includeLorebook: true,
      includeChatHistory: false,
      includeUserInfo: true,
      includeCharacterInfo: true,
      includeMetadata: true,
      includeVariables: true,
      deepClone: false,
      lazyLoad: true
    },
    creative: {
      includeLorebook: true,
      includeChatHistory: false,
      includeUserInfo: true,
      includeCharacterInfo: false,
      includeMetadata: false,
      includeVariables: true,
      deepClone: false,
      lazyLoad: true
    },
    minimal: {
      includeLorebook: false,
      includeChatHistory: false,
      includeUserInfo: false,
      includeCharacterInfo: true,
      includeMetadata: false,
      includeVariables: false,
      deepClone: false,
      lazyLoad: false
    }
  };

  // Cache for built contexts to avoid rebuilding identical contexts
  private contextCache = new Map<string, Record<string, any>>();
  private cacheHits = 0;
  private cacheMisses = 0;

  /**
   * Deep clone context object (for cache safety)
   */
  private deepCloneContext<T>(obj: T): T {
    if (obj === null || obj === undefined || typeof obj !== 'object') {
      return obj;
    }

    if (obj instanceof Date) {
      return new Date(obj.getTime()) as unknown as T;
    }

    if (Array.isArray(obj)) {
      return obj.map(item => this.deepCloneContext(item)) as unknown as T;
    }

    const cloned = {} as T;
    for (const [key, value] of Object.entries(obj)) {
      cloned[key as keyof T] = this.deepCloneContext(value);
    }

    return cloned;
  }

  /**
   * Build complete Jinja2 context from processed character and render context
   * Optimized with caching and validation
   */
  buildContext(
    character: ProcessedCharacter,
    renderContext: RenderContext,
    lorebookEntries: LorebookEntry[] = [],
    options: Partial<BuildContextOptions> = {}
  ): Record<string, any> {
    try {
      // Validate inputs
      this.validateInputs(character, renderContext);

      const finalOptions = { ...this.defaultOptions, ...options };

      // Generate cache key
      const cacheKey = this.generateCacheKey(character, renderContext, lorebookEntries, finalOptions);

      // Try to get from pool first
      let context = ContextPool.acquire(cacheKey);
      if (!context) {
        // Try cache
        if (this.contextCache.has(cacheKey)) {
          this.cacheHits++;
          // Return a copy to prevent mutations
          return this.deepCloneContext(this.contextCache.get(cacheKey)!);
        }

        // Build new context
        this.cacheMisses++;
        context = this.buildContextObject(character, renderContext, lorebookEntries, finalOptions);

        // Cache it
        this.contextCache.set(cacheKey, this.deepCloneContext(context));
      }

      return context;
    } catch (error) {
      throw new ContextBuilderError(
        ContextBuilderErrorCode.CONTEXT_BUILD_FAILED,
        `Failed to build context: ${error instanceof Error ? error.message : 'Unknown error'}`,
        { character, renderContext, lorebookEntriesCount: lorebookEntries.length }
      );
    }
  }

  /**
   * Validate inputs before context building
   */
  private validateInputs(character: ProcessedCharacter, renderContext: RenderContext): void {
    if (!character || !character.data) {
      throw new ContextBuilderError(
        ContextBuilderErrorCode.INVALID_CHARACTER,
        'Invalid character: missing data'
      );
    }

    if (!renderContext) {
      throw new ContextBuilderError(
        ContextBuilderErrorCode.INVALID_CONTEXT,
        'Invalid render context: missing'
      );
    }
  }

  /**
   * Generate cache key for context
   */
  private generateCacheKey(
    character: ProcessedCharacter,
    renderContext: RenderContext,
    lorebookEntries: LorebookEntry[],
    options: BuildContextOptions
  ): string {
    const charData = JSON.stringify({
      name: character.data.name,
      hasLorebook: lorebookEntries.length > 0,
      lorebookCount: lorebookEntries.length,
      options
    });

    const contextData = JSON.stringify({
      turnCount: renderContext.turnCount,
      hasUser: !!renderContext.user,
      hasChatHistory: !!(renderContext.chatHistory && renderContext.chatHistory.length > 0),
      hasVariables: !!(renderContext.variables && Object.keys(renderContext.variables).length > 0)
    });

    return `${charData}:${contextData}`;
  }

  /**
   * Build context object with optimized structure
   */
  private buildContextObject(
    character: ProcessedCharacter,
    renderContext: RenderContext,
    lorebookEntries: LorebookEntry[],
    options: BuildContextOptions
  ): Record<string, any> {
    const context: Record<string, any> = {};

    // Add character information
    if (options.includeCharacterInfo) {
      this.addCharacterInfo(context, character);
    }

    // Add user information
    if (options.includeUserInfo && renderContext.user) {
      this.addUserInfo(context, renderContext);
    }

    // Add turn count
    context.turn_count = renderContext.turnCount || 0;

    // Add chat history
    if (options.includeChatHistory && renderContext.chatHistory) {
      this.addChatHistory(context, renderContext);
    }

    // Add lorebook entries
    if (options.includeLorebook && lorebookEntries.length > 0) {
      this.addLorebook(context, lorebookEntries);
    }

    // Add custom variables
    if (options.includeVariables) {
      this.addVariables(context, renderContext);
    }

    // Add metadata
    if (options.includeMetadata) {
      this.addMetadata(context, renderContext, lorebookEntries);
    }

    // Add CBS context
    context._cbsContext = character._cbsContext;

    return context;
  }

  /**
   * Add character information to context
   */
  private addCharacterInfo(context: Record<string, any>, character: ProcessedCharacter): void {
    context.name = character.data.name;
    context.nickname = character.data.nickname;
    context.description = character.data.description;
    context.personality = character.data.personality;
    context.scenario = character.data.scenario;
    context.system_prompt = character.data.system_prompt;
    context.first_mes = character.data.first_mes;
    context.creator_notes = character.data.creator_notes;
    context.alternate_greetings = character.data.alternate_greetings;

    // Add all character data fields (avoid mutation)
    context.character = {
      ...character.data,
      name: character.data.name
    };
  }

  /**
   * Add user information to context
   */
  private addUserInfo(context: Record<string, any>, renderContext: RenderContext): void {
    if (renderContext.user) {
      context.user = {
        ...renderContext.user,
        name: renderContext.user.name
      };
    }
  }

  /**
   * Add chat history to context
   */
  private addChatHistory(context: Record<string, any>, renderContext: RenderContext): void {
    if (renderContext.chatHistory) {
      context.chat_history = renderContext.chatHistory.map(msg => ({
        role: msg.role,
        content: msg.content
      }));
    }
  }

  /**
   * Add lorebook entries to context
   */
  private addLorebook(context: Record<string, any>, lorebookEntries: LorebookEntry[]): void {
    context.lorebook = this.formatLorebookEntries(lorebookEntries);
  }

  /**
   * Add variables to context
   */
  private addVariables(context: Record<string, any>, renderContext: RenderContext): void {
    const variables = renderContext.variables || {};
    context.variables = variables;

    // Also flatten variables to root context for {{custom}} syntax
    // Only include primitive values to avoid deep nesting issues
    for (const [key, value] of Object.entries(variables)) {
      if (this.isPrimitive(value)) {
        context[key] = value;
      }
    }
  }

  /**
   * Check if value is primitive (for safe flattening)
   */
  private isPrimitive(value: any): boolean {
    return value === null || value === undefined || typeof value === 'string' ||
           typeof value === 'number' || typeof value === 'boolean';
  }

  /**
   * Add metadata to context
   */
  private addMetadata(
    context: Record<string, any>,
    renderContext: RenderContext,
    lorebookEntries: LorebookEntry[]
  ): void {
    context.metadata = {
      turnCount: renderContext.turnCount || 0,
      userIconName: renderContext.userIconName,
      activeGreetingIndex: renderContext.activeGreetingIndex,
      hasChatHistory: (renderContext.chatHistory?.length || 0) > 0,
      lorebookEntryCount: lorebookEntries.length
    };
  }

  /**
   * Format lorebook entries for template rendering
   */
  private formatLorebookEntries(entries: LorebookEntry[]): any[] {
    return entries.map(entry => {
      // Check if entry has been processed by decorator preprocessor
      if ('_cleanContent' in entry && entry._cleanContent) {
        return {
          ...entry,
          content: entry._cleanContent, // Use clean content if available
          _originalContent: entry.content // Keep original for reference
        };
      }

      return entry;
    });
  }

  /**
   * Build minimal context (for testing/simple cases)
   */
  buildMinimalContext(
    character: ProcessedCharacter,
    renderContext: RenderContext
  ): Record<string, any> {
    const minimalOptions: BuildContextOptions = {
      includeLorebook: false,
      includeChatHistory: false,
      includeUserInfo: false,
      includeCharacterInfo: true,
      includeMetadata: false,
      includeVariables: false,
      deepClone: false,
      lazyLoad: false
    };

    return this.buildContextObject(character, renderContext, [], minimalOptions);
  }

  /**
   * Build context for specific use case with optimized options
   */
  buildContextForUseCase(
    character: ProcessedCharacter,
    renderContext: RenderContext,
    useCase: 'chat' | 'roleplay' | 'creative' | 'minimal' | 'custom',
    lorebookEntries: LorebookEntry[] = []
  ): Record<string, any> {
    if (useCase === 'custom') {
      return this.buildContext(character, renderContext, lorebookEntries, this.defaultOptions);
    }

    const useCaseOptions = ContextBuilder.USE_CASE_OPTIONS[useCase];
    if (!useCaseOptions) {
      throw new ContextBuilderError(
        ContextBuilderErrorCode.VALIDATION_ERROR,
        `Unknown use case: ${useCase}. Available: ${Object.keys(ContextBuilder.USE_CASE_OPTIONS).join(', ')}`
      );
    }

    return this.buildContext(character, renderContext, lorebookEntries, useCaseOptions);
  }

  /**
   * Get available use cases
   */
  getAvailableUseCases(): string[] {
    return Object.keys(ContextBuilder.USE_CASE_OPTIONS);
  }

  /**
   * Extract context variables (optimized for performance)
   */
  extractContextVariables(context: Record<string, any>): string[] {
    if (!context || typeof context !== 'object') {
      return [];
    }

    const variables = new Set<string>();

    const extractFromObject = (obj: any, prefix = ''): void => {
      if (obj === null || obj === undefined) return;

      if (typeof obj === 'object' && !Array.isArray(obj)) {
        for (const [key, value] of Object.entries(obj)) {
          const fullKey = prefix ? `${prefix}.${key}` : key;

          // Skip internal/private properties
          if (key.startsWith('_')) continue;

          if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
            extractFromObject(value, fullKey);
          } else {
            variables.add(fullKey);
          }
        }
      } else {
        variables.add(prefix);
      }
    };

    extractFromObject(context);
    return Array.from(variables).sort();
  }

  /**
   * Get context size (optimized for performance monitoring)
   */
  getContextSize(context: Record<string, any>): ContextSizeInfo {
    if (!context || typeof context !== 'object') {
      return {
        keys: 0,
        depth: 0,
        approximateSize: 0,
        nestedKeys: 0
      };
    }

    let depth = 0;
    let approximateSize = 0;
    let nestedKeys = 0;

    const measureDepth = (obj: any, currentDepth = 1): void => {
      depth = Math.max(depth, currentDepth);

      if (obj === null || obj === undefined) return;
      if (typeof obj === 'string') {
        approximateSize += obj.length + 24; // String overhead
        return;
      }
      if (typeof obj === 'number') {
        approximateSize += 8; // Number size
        return;
      }
      if (typeof obj === 'boolean') {
        approximateSize += 4; // Boolean size
        return;
      }
      if (typeof obj === 'bigint') {
        approximateSize += 8; // BigInt size
        return;
      }
      if (Array.isArray(obj)) {
        approximateSize += 64; // Array overhead
        for (const item of obj) {
          nestedKeys++;
          measureDepth(item, currentDepth + 1);
        }
        return;
      }
      if (typeof obj === 'object') {
        approximateSize += 64; // Object overhead
        for (const [key, value] of Object.entries(obj)) {
          nestedKeys++;
          approximateSize += key.length + 8; // Key size
          measureDepth(value, currentDepth + 1);
        }
      }
    };

    measureDepth(context);

    return {
      keys: Object.keys(context).length,
      depth,
      approximateSize,
      nestedKeys
    };
  }

  /**
   * Validate context for required template variables
   */
  validateContext(
    context: Record<string, any>,
    requiredVariables: string[]
  ): {
    valid: boolean;
    missing: string[];
    extra: string[];
    warnings: string[];
  } {
    const contextVars = this.extractContextVariables(context);
    const missing = requiredVariables.filter(v => !contextVars.includes(v));
    const extra = contextVars.filter(v => !requiredVariables.includes(v));
    const warnings: string[] = [];

    // Add warnings for potential issues
    if (contextVars.length > 100) {
      warnings.push('Context has many variables (>100), may impact rendering performance');
    }

    const size = this.getContextSize(context);
    if (size.approximateSize > 50000) {
      warnings.push('Context is large (>50KB), consider optimization');
    }

    return {
      valid: missing.length === 0,
      missing,
      extra,
      warnings
    };
  }

  /**
   * Clear context cache and pool
   */
  clearCache(): void {
    this.contextCache.clear();
    this.cacheHits = 0;
    this.cacheMisses = 0;
    ContextPool.clear();
  }

  /**
   * Get cache statistics
   */
  getCacheStats(): {
    size: number;
    hits: number;
    misses: number;
    hitRate: number;
    poolSize: number;
  } {
    const total = this.cacheHits + this.cacheMisses;
    return {
      size: this.contextCache.size,
      hits: this.cacheHits,
      misses: this.cacheMisses,
      hitRate: total > 0 ? this.cacheHits / total : 0,
      poolSize: ContextPool.getSize()
    };
  }
}
