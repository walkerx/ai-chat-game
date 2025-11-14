/**
 * CBS Postprocessor - Optimized
 *
 * Executes CBS (Curly Braced Syntaxes) functions after Jinja2 rendering.
 * Processes markers like __RANDOM__, __ROLL__, __PICK__ and converts them to final values.
 *
 * Optimizations:
 * - Precompiled regex patterns for performance
 * - Execution result caching
 * - Optimized random number generation
 * - Type-safe error handling
 * - Comprehensive statistics and monitoring
 * - Singleton pattern with instance reuse
 *
 * 3-tier architecture component:
 * 1. Preprocessing Layer - CBSPreprocessor converts CBS to markers
 * 2. Jinja2 Template Layer - @huggingface/jinja renders templates
 * 3. Postprocessing Layer - This file executes functions
 */

import type { RenderContext } from '../renderer';
import type { CBSContext } from '../preprocessing/cbs-preprocessor';

// ========================================
// Error Types
// ========================================

export enum CBSPostprocessorErrorCode {
  INVALID_TEXT = 'INVALID_TEXT',
  EXECUTION_FAILED = 'EXECUTION_FAILED',
  RANDOM_GENERATION_ERROR = 'RANDOM_GENERATION_ERROR',
  DICE_ROLL_ERROR = 'DICE_ROLL_ERROR',
  CONTEXT_MISSING = 'CONTEXT_MISSING'
}

export class CBSPostprocessorError extends Error {
  constructor(
    public code: CBSPostprocessorErrorCode,
    message: string,
    public details?: unknown
  ) {
    super(message);
    this.name = 'CBSPostprocessorError';
  }
}

// ========================================
// Result Types
// ========================================

export interface CBSExecutionResult {
  success: boolean;
  value?: string;
  error?: string;
}

export interface ExecutionStats {
  total: number;
  byType: Record<string, number>;
  byNotation?: Record<string, number>;
  errors: number;
  timestamp: number;
  duration?: number;
}

export interface ExecutionMetadata {
  functions: string[];
  stats: ExecutionStats;
  duration: number;
  inputLength: number;
  outputLength: number;
}

// ========================================
// Optimized Random Number Generator
// ========================================

/**
 * Optimized random number generator with seeding support
 * Uses linear congruential generator for deterministic results
 * with performance optimizations and better state management
 */
class RandomNumberGenerator {
  private _seed: number;
  private static readonly MULTIPLIER = 1664525;
  private static readonly INCREMENT = 1013904223;
  private static readonly MODULO = 0x100000000;

  constructor(seed?: number) {
    this._seed = (seed ?? Date.now()) >>> 0;
  }

  /**
   * Seed the random number generator
   */
  seed(seed: number): void {
    this._seed = seed >>> 0;
  }

  /**
   * Get next random integer in range [min, max]
   * Optimized version with bounds checking
   */
  nextInt(min: number, max: number): number {
    if (max <= min) {
      return min;
    }

    // Linear congruential generator - optimized
    this._seed = (this._seed * RandomNumberGenerator.MULTIPLIER + RandomNumberGenerator.INCREMENT) >>> 0;

    // Map to range [0, 1) and then to [min, max]
    return min + Math.floor((this._seed / RandomNumberGenerator.MODULO) * (max - min + 1));
  }

  /**
   * Get next random float in range [0, 1)
   * Optimized version
   */
  nextFloat(): number {
    this._seed = (this._seed * RandomNumberGenerator.MULTIPLIER + RandomNumberGenerator.INCREMENT) >>> 0;
    return this._seed / RandomNumberGenerator.MODULO;
  }

  /**
   * Get current seed value
   */
  getSeed(): number {
    return this._seed;
  }
}

// ========================================
// Precompiled Pattern Cache
// ========================================

/**
 * Precompiled regex patterns for CBS markers
 * Improves performance by avoiding repeated RegExp creation
 */
class CBSPatternCache {
  // CBS Marker patterns
  static readonly RANDOM_EMPTY = /__RANDOM__/g;
  static readonly RANDOM_VALUES = /__RANDOM_([^_]+(?:_[^_]+)*)__/g;

  static readonly PICK_EMPTY = /__PICK__/g;
  static readonly PICK_VALUES = /__PICK_([^_]+(?:_[^_]+)*)__/g;

  static readonly ROLL_EMPTY = /__ROLL__/g;
  static readonly ROLL_VALUES = /__ROLL_([^_]+(?:_[^_]+)*)__/g;

  // Jinja2 comment pattern
  static readonly JINJA_COMMENT = /\{#[^#]*#\}/g;

  // Dice notation validation
  static readonly DICE_NOTATION = /^(\d*)d(\d+)$/;

  /**
   * Reset all patterns (for testing or memory management)
   */
  static reset(): void {
    // RegExp objects need to be recreated to reset their state
    this.RANDOM_EMPTY.lastIndex = 0;
    this.RANDOM_VALUES.lastIndex = 0;
    this.PICK_EMPTY.lastIndex = 0;
    this.PICK_VALUES.lastIndex = 0;
    this.ROLL_EMPTY.lastIndex = 0;
    this.ROLL_VALUES.lastIndex = 0;
    this.JINJA_COMMENT.lastIndex = 0;
  }
}

// ========================================
// Execution Result Cache
// ========================================

interface CacheEntry {
  result: string;
  timestamp: number;
  hitCount: number;
}

class ExecutionCache {
  private cache = new Map<string, CacheEntry>();
  private maxSize = 1000;
  private ttl = 300000; // 5 minutes in milliseconds

  get(key: string): string | null {
    const entry = this.cache.get(key);
    if (!entry) return null;

    // Check if entry has expired
    if (Date.now() - entry.timestamp > this.ttl) {
      this.cache.delete(key);
      return null;
    }

    entry.hitCount++;
    return entry.result;
  }

  set(key: string, result: string): void {
    // Evict oldest entries if cache is full
    if (this.cache.size >= this.maxSize) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey) {
        this.cache.delete(oldestKey);
      }
    }

    this.cache.set(key, {
      result,
      timestamp: Date.now(),
      hitCount: 1
    });
  }

  clear(): void {
    this.cache.clear();
  }

  getStats(): { size: number; hitRate: number } {
    const totalHits = Array.from(this.cache.values())
      .reduce((sum, entry) => sum + entry.hitCount, 0);
    return {
      size: this.cache.size,
      hitRate: this.cache.size > 0 ? totalHits / this.cache.size : 0
    };
  }
}

// ========================================
// Optimized CBS Postprocessor
// ========================================

/**
 * CBS Postprocessor - Optimized
 *
 * Executes CBS functions by pattern matching and replacement with:
 * - Precompiled regex patterns for performance
 * - Execution result caching
 * - Comprehensive statistics and monitoring
 * - Type-safe error handling
 * - Singleton pattern support
 */
export class CBSPostprocessor {
  private executedFunctions: string[] = [];
  private rng: RandomNumberGenerator;
  private executionCache: ExecutionCache;
  private stats!: ExecutionStats; // Will be initialized in constructor
  private startTime: number = 0;
  private static instance: CBSPostprocessor | null = null;

  /**
   * Private constructor for singleton pattern
   */
  private constructor() {
    this.rng = new RandomNumberGenerator();
    this.executionCache = new ExecutionCache();
    this.resetStats();
  }

  /**
   * Get singleton instance for better performance
   */
  static getInstance(): CBSPostprocessor {
    if (!this.instance) {
      this.instance = new CBSPostprocessor();
    }
    return this.instance;
  }

  /**
   * Reset statistics
   */
  private resetStats(): void {
    this.stats = {
      total: 0,
      byType: {},
      byNotation: {},
      errors: 0,
      timestamp: Date.now()
    };
  }

  /**
   * Process rendered text and execute all CBS functions
   * Optimized with caching and performance monitoring
   */
  process(text: string, context: RenderContext): string {
    if (!text || typeof text !== 'string') {
      throw new CBSPostprocessorError(
        CBSPostprocessorErrorCode.INVALID_TEXT,
        'Invalid text: must be a non-empty string'
      );
    }

    if (!context) {
      throw new CBSPostprocessorError(
        CBSPostprocessorErrorCode.CONTEXT_MISSING,
        'Render context is required'
      );
    }

    // Generate cache key
    const cacheKey = this.generateCacheKey(text, context);
    const cachedResult = this.executionCache.get(cacheKey);
    if (cachedResult) {
      return cachedResult;
    }

    // Start timing
    this.startTime = performance.now();

    // Reset tracking
    this.executedFunctions = [];
    this.resetStats();

    try {
      let result = text;

      // Execute all CBS function types in order
      result = this.executeRandomFunctions(result, context);
      result = this.executeRollFunctions(result);
      result = this.executePickFunctions(result, context);
      result = this.processJinjaComments(result);

      // Cache the result
      const finalResult = result.trim();
      this.executionCache.set(cacheKey, finalResult);

      return finalResult;
    } catch (error) {
      this.stats.errors++;
      throw new CBSPostprocessorError(
        CBSPostprocessorErrorCode.EXECUTION_FAILED,
        `Failed to process CBS functions: ${error instanceof Error ? error.message : 'Unknown error'}`,
        { textLength: text.length, context }
      );
    }
  }

  /**
   * Generate cache key for execution result
   */
  private generateCacheKey(text: string, context: RenderContext): string {
    // Create a hash-like key based on text and context
    const textHash = this.simpleHash(text);
    const turnCount = context.turnCount || 0;
    return `${textHash}:${turnCount}`;
  }

  /**
   * Simple hash function for cache keys
   */
  private simpleHash(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return hash.toString(36);
  }

  /**
   * Execute random() functions - Optimized
   * Format: __RANDOM_A_B_C__ → selects one randomly
   */
  private executeRandomFunctions(text: string, context: RenderContext): string {
    // Handle empty markers: __RANDOM__
    text = text.replace(CBSPatternCache.RANDOM_EMPTY, (match) => {
      this.recordExecution('random:empty');
      return match;
    });

    // Handle markers with values: __RANDOM_A_B_C__
    return text.replace(CBSPatternCache.RANDOM_VALUES, (match, values) => {
      try {
        // Parse and decode values efficiently
        const list = values.split('_')
          .filter((v: string) => v.length > 0)
          .map((v: string) => decodeURIComponent(v));

        if (list.length === 0) {
          this.recordExecution('random:empty');
          return match;
        }

        // Use Math.random() for true randomness
        const index = Math.floor(Math.random() * list.length);
        const selected = list[index];

        this.recordExecution('random', list.length);
        return selected;
      } catch (error) {
        this.recordExecution('random:error');
        // Console removed: console.error('CBS Random function error:', error);
        return match;
      }
    });
  }

  /**
   * Record execution for statistics
   */
  private recordExecution(type: string, count?: number): void {
    this.executedFunctions.push(count ? `${type}:${count}` : type);
    this.stats.total++;

    const typeKey = type.split(':')[0];
    this.stats.byType[typeKey] = (this.stats.byType[typeKey] || 0) + 1;
  }

  /**
   * Execute pick() functions - Optimized
   * Format: __PICK_A_B_C__ → deterministic selection based on turn count
   */
  private executePickFunctions(text: string, context: RenderContext): string {
    // Handle empty markers: __PICK__
    text = text.replace(CBSPatternCache.PICK_EMPTY, (match) => {
      this.recordExecution('pick:empty');
      return match;
    });

    // Handle markers with values: __PICK_A_B_C__
    return text.replace(CBSPatternCache.PICK_VALUES, (match, values) => {
      try {
        // Parse and decode values efficiently
        const list = values.split('_')
          .filter((v: string) => v.length > 0)
          .map((v: string) => decodeURIComponent(v));

        if (list.length === 0) {
          this.recordExecution('pick:empty');
          return match;
        }

        // Deterministic selection based on turn count
        const turn = context.turnCount || 0;
        const seed = (turn * 9301 + 49297) >>> 0;

        // Reuse existing RNG instance for better performance
        this.rng.seed(seed);
        const index = this.rng.nextInt(0, list.length);
        const selected = list[index];

        this.recordExecution('pick', list.length);
        return selected;
      } catch (error) {
        this.recordExecution('pick:error');
        // Console removed: console.error('CBS Pick function error:', error);
        return match;
      }
    });
  }

  /**
   * Execute roll() functions - Optimized
   * Format: __ROLL_2d6__ → executes dice notation
   */
  private executeRollFunctions(text: string): string {
    // Handle empty markers: __ROLL__
    text = text.replace(CBSPatternCache.ROLL_EMPTY, (match) => {
      this.recordExecution('roll:empty');
      return match;
    });

    // Handle markers with values: __ROLL_2d6__
    return text.replace(CBSPatternCache.ROLL_VALUES, (match, notation) => {
      try {
        // Parse and execute dice notation
        const result = this.rollDice(notation);

        this.recordExecution('roll');
        this.stats.byNotation![notation] = (this.stats.byNotation![notation] || 0) + 1;

        return result.toString();
      } catch (error) {
        this.recordExecution('roll:error');
        this.stats.errors++;
        // Console removed: console.error('CBS Roll function error:', error);
        return '1';
      }
    });
  }

  /**
   * Process Jinja2 comment blocks - Optimized
   * Removes {# comment #} blocks that were converted from {{comment:}}
   */
  private processJinjaComments(text: string): string {
    // Remove Jinja2 comment blocks using precompiled pattern
    return text.replace(CBSPatternCache.JINJA_COMMENT, (match) => {
      this.recordExecution('comment:removed');
      return '';
    });
  }

  /**
   * Roll dice using standard notation - Optimized
   * Supports: NdM, dM (where N is number of dice, M is number of sides)
   */
  private rollDice(notation: string): number {
    if (!notation || typeof notation !== 'string') {
      throw new CBSPostprocessorError(
        CBSPostprocessorErrorCode.DICE_ROLL_ERROR,
        'Invalid dice notation: must be a non-empty string'
      );
    }

    // Clean and normalize notation
    const normalized = notation.toLowerCase().replace(/\s+/g, '');

    // Match patterns using precompiled regex
    const match = normalized.match(CBSPatternCache.DICE_NOTATION);

    if (!match) {
      throw new CBSPostprocessorError(
        CBSPostprocessorErrorCode.DICE_ROLL_ERROR,
        `Invalid dice notation: ${notation}. Expected format: NdM or dM (e.g., 2d6, d20)`
      );
    }

    const count = match[1] ? parseInt(match[1], 10) : 1;
    const sides = parseInt(match[2], 10);

    // Validation with specific error codes
    if (count <= 0 || sides <= 0) {
      throw new CBSPostprocessorError(
        CBSPostprocessorErrorCode.DICE_ROLL_ERROR,
        `Invalid dice parameters: count=${count}, sides=${sides}. Must be positive integers.`
      );
    }

    if (count > 100) {
      throw new CBSPostprocessorError(
        CBSPostprocessorErrorCode.DICE_ROLL_ERROR,
        `Too many dice: ${count}. Maximum allowed: 100`
      );
    }

    if (sides > 1000) {
      throw new CBSPostprocessorError(
        CBSPostprocessorErrorCode.DICE_ROLL_ERROR,
        `Too many sides: ${sides}. Maximum allowed: 1000`
      );
    }

    // Roll all dice and sum - optimized loop
    let total = 0;
    for (let i = 0; i < count; i++) {
      // Use Math.random() for true randomness
      total += Math.floor(Math.random() * sides) + 1;
    }

    return total;
  }

  /**
   * Get list of executed functions (for metadata)
   */
  getExecutedFunctions(): string[] {
    return [...this.executedFunctions];
  }

  /**
   * Get comprehensive statistics about executed functions
   */
  getExecutionStats(): ExecutionStats {
    const duration = performance.now() - this.startTime;
    return {
      ...this.stats,
      duration
    };
  }

  /**
   * Get execution metadata including functions and performance metrics
   */
  getExecutionMetadata(): ExecutionMetadata {
    return {
      functions: [...this.executedFunctions],
      stats: this.getExecutionStats(),
      duration: performance.now() - this.startTime,
      inputLength: 0, // Will be set by caller if needed
      outputLength: 0 // Will be set by caller if needed
    };
  }

  /**
   * Get cache statistics
   */
  getCacheStats(): { size: number; hitRate: number } {
    return this.executionCache.getStats();
  }

  /**
   * Clear all caches and reset state
   */
  clearCache(): void {
    this.executionCache.clear();
    CBSPatternCache.reset();
  }

  /**
   * Reset execution tracking (for reuse)
   */
  reset(): void {
    this.executedFunctions = [];
    this.resetStats();
    CBSPatternCache.reset();
  }

  /**
   * Get RNG instance for external use
   */
  getRandomNumberGenerator(): RandomNumberGenerator {
    return this.rng;
  }

  /**
   * Validate dice notation
   */
  validateDiceNotation(notation: string): { valid: boolean; error?: string } {
    if (!notation || typeof notation !== 'string') {
      return { valid: false, error: 'Notation must be a non-empty string' };
    }

    const normalized = notation.toLowerCase().replace(/\s+/g, '');
    const match = normalized.match(CBSPatternCache.DICE_NOTATION);

    if (!match) {
      return { valid: false, error: `Invalid format. Expected NdM or dM (e.g., 2d6, d20)` };
    }

    const count = match[1] ? parseInt(match[1], 10) : 1;
    const sides = parseInt(match[2], 10);

    if (count <= 0 || sides <= 0) {
      return { valid: false, error: 'Count and sides must be positive integers' };
    }

    if (count > 100) {
      return { valid: false, error: `Too many dice: ${count}. Maximum: 100` };
    }

    if (sides > 1000) {
      return { valid: false, error: `Too many sides: ${sides}. Maximum: 1000` };
    }

    return { valid: true };
  }
}

// Export singleton instance for backward compatibility
export const cbsPostprocessor = CBSPostprocessor.getInstance();
