/**
 * Lorebook Indexer
 *
 * Provides fast lookup and filtering of lorebook entries using indexes.
 * Optimizes lorebook matching performance through:
 * - Keyword-based indexing
 * - Decorator-based grouping
 * - Turn-based caching
 *
 * 3-tier architecture component:
 * 1. Preprocessing Layer - This file provides indexed lorebook access
 * 2. Jinja2 Template Layer - @huggingface/jinja renders templates
 * 3. Postprocessing Layer - CBSPostprocessor executes CBS functions
 */

import type { LorebookEntry } from '../lorebook';
import type { DecoratedLorebookEntry, ParsedDecorator } from './decorator-preprocessor';

export interface LorebookIndex {
  /** Keyword-based index for fast key lookups */
  keywordIndex: Map<string, Set<number>>;
  /** Decorator-based grouping */
  decoratorIndex: Map<string, number[]>;
  /** Turn-based cache for depth/activate_after matching */
  turnIndex: Map<number, number[]>;
  /** Cached filtered results by turn */
  cache: Map<number, { entries: number[]; timestamp: number }>;
  /** All entries */
  entries: DecoratedLorebookEntry[];
}

export interface IndexOptions {
  /** Maximum cache entries to maintain */
  maxCacheSize: number;
  /** Cache TTL in milliseconds */
  cacheTTL: number;
  /** Enable keyword indexing */
  enableKeywordIndex: boolean;
  /** Enable decorator indexing */
  enableDecoratorIndex: boolean;
  /** Enable turn-based caching */
  enableTurnCache: boolean;
}

/**
 * Lorebook Indexer
 *
 * Creates and maintains indexes for fast lorebook entry lookup.
 * Provides performance optimizations for large lorebooks.
 */
export class LorebookIndexer {
  private index: LorebookIndex;
  private options: IndexOptions;

  constructor(options: Partial<IndexOptions> = {}) {
    this.options = {
      maxCacheSize: 100,
      cacheTTL: 30000, // 30 seconds
      enableKeywordIndex: true,
      enableDecoratorIndex: true,
      enableTurnCache: true,
      ...options
    };

    this.index = {
      keywordIndex: new Map(),
      decoratorIndex: new Map(),
      turnIndex: new Map(),
      cache: new Map(),
      entries: []
    };
  }

  /**
   * Build index from lorebook entries
   */
  buildIndex(entries: DecoratedLorebookEntry[]): void {
    this.index.entries = entries;
    this.index.keywordIndex.clear();
    this.index.decoratorIndex.clear();
    this.index.turnIndex.clear();

    // Build keyword index
    if (this.options.enableKeywordIndex) {
      this.buildKeywordIndex(entries);
    }

    // Build decorator index
    if (this.options.enableDecoratorIndex) {
      this.buildDecoratorIndex(entries);
    }

    // Build turn index for depth/activate_after
    if (this.options.enableTurnCache) {
      this.buildTurnIndex(entries);
    }

    // Clear cache when rebuilding index
    this.index.cache.clear();
  }

  /**
   * Build keyword-based index
   */
  private buildKeywordIndex(entries: DecoratedLorebookEntry[]): void {
    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i];
      if (!entry.keys) continue;

      for (const key of entry.keys) {
        const normalizedKey = key.toLowerCase();
        if (!this.index.keywordIndex.has(normalizedKey)) {
          this.index.keywordIndex.set(normalizedKey, new Set());
        }
        this.index.keywordIndex.get(normalizedKey)!.add(i);
      }
    }
  }

  /**
   * Build decorator-based index
   */
  private buildDecoratorIndex(entries: DecoratedLorebookEntry[]): void {
    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i];
      const decorators: ParsedDecorator[] = entry._parsedDecorators || [];
      for (const decorator of decorators) {
        const decoratorKey = `${decorator.name}:${decorator.value || 'true'}`;
        if (!this.index.decoratorIndex.has(decoratorKey)) {
          this.index.decoratorIndex.set(decoratorKey, []);
        }
        this.index.decoratorIndex.get(decoratorKey)!.push(i);
      }
    }
  }

  /**
   * Build turn-based index for depth/activate_after decorators
   */
  private buildTurnIndex(entries: DecoratedLorebookEntry[]): void {
    for (let i = 0; i < entries.length; i++) {
      const decorators: ParsedDecorator[] = entries[i]._parsedDecorators || [];
      for (const decorator of decorators) {
        if (decorator.name === 'depth' && decorator.numericValue !== undefined) {
          const turn = decorator.numericValue;
          if (!this.index.turnIndex.has(turn)) {
            this.index.turnIndex.set(turn, []);
          }
          this.index.turnIndex.get(turn)!.push(i);
        } else if (decorator.name === 'activate_after' && decorator.numericValue !== undefined) {
          // Store with activation turn - 1 (last turn it shouldn't appear)
          const activationTurn = decorator.numericValue;
          if (!this.index.turnIndex.has(activationTurn - 1)) {
            this.index.turnIndex.set(activationTurn - 1, []);
          }
          this.index.turnIndex.get(activationTurn - 1)!.push(i);
        }
      }
    }
  }

  /**
   * Get entries by keyword
   */
  getEntriesByKey(keyword: string): number[] {
    if (!this.options.enableKeywordIndex) {
      return [];
    }

    const normalizedKey = keyword.toLowerCase();
    const indexSet = this.index.keywordIndex.get(normalizedKey);
    return indexSet ? Array.from(indexSet) : [];
  }

  /**
   * Get entries with specific decorator
   */
  getEntriesByDecorator(decoratorName: string, decoratorValue?: string): number[] {
    if (!this.options.enableDecoratorIndex) {
      return [];
    }

    const decoratorKey = `${decoratorName}:${decoratorValue || 'true'}`;
    const indexArray = this.index.decoratorIndex.get(decoratorKey);
    return indexArray ? [...indexArray] : [];
  }

  /**
   * Get cached filtered entries for turn
   */
  getCachedEntries(turnCount: number): number[] | null {
    if (!this.options.enableTurnCache) {
      return null;
    }

    const cached = this.index.cache.get(turnCount);
    if (!cached) {
      return null;
    }

    // Check if cache is still valid
    const age = Date.now() - cached.timestamp;
    if (age > this.options.cacheTTL) {
      this.index.cache.delete(turnCount);
      return null;
    }

    return cached.entries;
  }

  /**
   * Cache filtered entries for turn
   */
  setCachedEntries(turnCount: number, entryIndices: number[]): void {
    if (!this.options.enableTurnCache) {
      return;
    }

    // Check cache size limit
    if (this.index.cache.size >= this.options.maxCacheSize) {
      // Remove oldest entry
      const firstKey = this.index.cache.keys().next().value;
      if (firstKey !== undefined) {
        this.index.cache.delete(firstKey);
      }
    }

    this.index.cache.set(turnCount, {
      entries: entryIndices,
      timestamp: Date.now()
    });
  }

  /**
   * Get entries for turn (using cache or turn index)
   */
  getEntriesForTurn(turnCount: number): number[] {
    // Check cache first
    const cached = this.getCachedEntries(turnCount);
    if (cached !== null) {
      return cached;
    }

    // Use turn index if available
    const turnEntries = this.index.turnIndex.get(turnCount) || [];

    // Cache the result
    this.setCachedEntries(turnCount, turnEntries);

    return turnEntries;
  }

  /**
   * Get all entries
   */
  getAllEntries(): DecoratedLorebookEntry[] {
    return this.index.entries;
  }

  /**
   * Get entry by index
   */
  getEntry(index: number): DecoratedLorebookEntry | null {
    return this.index.entries[index] || null;
  }

  /**
   * Get index statistics
   */
  getIndexStats(): {
    totalEntries: number;
    keywordIndexSize: number;
    decoratorIndexSize: number;
    turnIndexSize: number;
    cacheSize: number;
    uniqueKeys: number;
    uniqueDecorators: number;
  } {
    return {
      totalEntries: this.index.entries.length,
      keywordIndexSize: this.index.keywordIndex.size,
      decoratorIndexSize: this.index.decoratorIndex.size,
      turnIndexSize: this.index.turnIndex.size,
      cacheSize: this.index.cache.size,
      uniqueKeys: this.index.keywordIndex.size,
      uniqueDecorators: this.index.decoratorIndex.size
    };
  }

  /**
   * Clear all caches
   */
  clearCache(): void {
    this.index.cache.clear();
  }

  /**
   * Update options
   */
  updateOptions(newOptions: Partial<IndexOptions>): void {
    this.options = { ...this.options, ...newOptions };
  }

  /**
   * Search entries by content substring
   */
  searchContent(query: string): number[] {
    const results: number[] = [];
    const searchTerm = query.toLowerCase();

    for (let i = 0; i < this.index.entries.length; i++) {
      const entry = this.index.entries[i];
      const content = entry._cleanContent || entry.content || '';
      if (content.toLowerCase().includes(searchTerm)) {
        results.push(i);
      }
    }

    return results;
  }
}
