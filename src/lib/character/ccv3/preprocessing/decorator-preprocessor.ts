/**
 * Decorator Preprocessor
 *
 * Extracts and processes @@decorator syntax from lorebook entries.
 * Supports decorators like @@depth, @@activate_after, @@constant, @@position.
 *
 * 3-tier architecture component:
 * 1. Preprocessing Layer - This file extracts and applies decorators
 * 2. Jinja2 Template Layer - @huggingface/jinja renders templates
 * 3. Postprocessing Layer - CBSPostprocessor executes CBS functions
 */

import type { LorebookEntry } from '../lorebook';
import { DecoratorParser } from './decorator-parser';
import { DecoratorEvaluator, type EvaluationResult } from './decorator-evaluator';
import { LorebookIndexer } from './lorebook-indexer';

export interface DecoratedLorebookEntry extends LorebookEntry {
  _parsedDecorators?: ParsedDecorator[];
  _cleanContent?: string;
}

export interface LorebookDecorator {
  name: string;
  value?: string;
  lineNumber: number;
}

export interface MatchingContext {
  turnCount: number;
  messageHistory: string[];
  activeGreetingIndex?: number;
  userIconName?: string;
  tokenBudget?: number;
  scanDepth?: number;
  recursiveScanning: boolean;
  // Performance optimization options
  enableIndexing?: boolean;
  maxEntriesToScan?: number;
}

export interface ParsedDecorator extends LorebookDecorator {
  name: string;
  value?: string;
  lineNumber: number;
  rawValue?: string;
  numericValue?: number;
  booleanValue?: boolean;
}

/**
 * Decorator Preprocessor
 *
 * Extracts decorators from lorebook entries and applies filtering based on context.
 * Supports scan depth limiting and recursive scanning for performance optimization.
 */
export class DecoratorPreprocessor {
  private parser: DecoratorParser;
  private evaluator: DecoratorEvaluator;
  private indexer: LorebookIndexer;
  private appliedDecorators: string[] = [];

  constructor() {
    this.parser = new DecoratorParser();
    this.evaluator = new DecoratorEvaluator();
    this.indexer = new LorebookIndexer();
  }

  /**
   * Extract decorators from lorebook entries
   * Returns entries with decorators parsed and stored
   */
  extractDecorators(entries: LorebookEntry[]): DecoratedLorebookEntry[] {
    return entries.map(entry => {
      const decorators = this.parser.parseDecorators(entry);
      const cleanContent = this.parser.extractCleanContent(entry);

      const decoratedEntry: DecoratedLorebookEntry = {
        ...entry,
        _parsedDecorators: decorators,
        _cleanContent: cleanContent
      };

      return decoratedEntry;
    });
  }

  /**
   * Apply decorators to filter entries based on matching context
   * Only entries whose decorators match the context are included
   * Supports scan depth limiting and recursive scanning
   */
  applyDecorators(
    entries: DecoratedLorebookEntry[],
    context: MatchingContext
  ): DecoratedLorebookEntry[] {
    this.appliedDecorators = [];

    // Build index if enabled
    if (context.enableIndexing) {
      this.indexer.buildIndex(entries);
    }

    // Use indexer for turn-based lookups
    let candidateEntries: DecoratedLorebookEntry[] = entries;

    if (context.enableIndexing && context.scanDepth !== undefined) {
      // Use index to get entries for current turn
      const turnEntries = this.indexer.getEntriesForTurn(context.turnCount);
      candidateEntries = turnEntries.map(i => this.indexer.getEntry(i)).filter(e => e !== null) as DecoratedLorebookEntry[];

      // Also include entries without depth/activate_after decorators (constant entries)
      const noTurnDecorators = entries.filter(e => {
        const decorators = e._parsedDecorators || [];
        return !decorators.some(d => d.name === 'depth' || d.name === 'activate_after');
      });

      // Merge and deduplicate
      const seen = new Set<number>();
      candidateEntries = candidateEntries.filter((entry, idx) => {
        const key = entries.indexOf(entry);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });

      // Add non-turn-specific entries
      candidateEntries = [...candidateEntries, ...noTurnDecorators];
    }

    // Apply scan depth limiting
    if (context.scanDepth !== undefined) {
      // Limit entries to scan based on scanDepth
      candidateEntries = candidateEntries.slice(0, context.scanDepth);
    }

    // Apply max entries limit
    if (context.maxEntriesToScan !== undefined) {
      candidateEntries = candidateEntries.slice(0, context.maxEntriesToScan);
    }

    // Evaluate decorators for candidate entries
    const filteredEntries: DecoratedLorebookEntry[] = [];

    for (const entry of candidateEntries) {
      const decorators = entry._parsedDecorators || [];

      // Evaluate decorators
      const evaluation = this.evaluator.evaluateDecorators(decorators, {
        ...context,
        // Add scan depth to context for evaluator
        scanDepth: context.scanDepth
      });

      // Track which decorators were applied
      for (const decorator of evaluation.matchedDecorators) {
        if (!this.appliedDecorators.includes(decorator.name)) {
          this.appliedDecorators.push(decorator.name);
        }
      }

      // Include entry only if all decorators match
      if (evaluation.shouldInclude) {
        filteredEntries.push(entry);
      }
    }

    return filteredEntries;
  }

  /**
   * Get list of decorator names that were applied
   */
  getAppliedDecorators(): string[] {
    return [...this.appliedDecorators];
  }

  /**
   * Get indexer for advanced lorebook operations
   */
  getIndexer(): LorebookIndexer {
    return this.indexer;
  }

  /**
   * Build index for current entries (for testing or manual indexing)
   */
  buildIndex(entries: DecoratedLorebookEntry[]): void {
    this.indexer.buildIndex(entries);
  }

  /**
   * Search lorebook by keyword
   */
  searchByKeyword(entries: DecoratedLorebookEntry[], keyword: string): DecoratedLorebookEntry[] {
    // If not using indexer, do linear search
    if (!this.indexer || !this.indexer.getAllEntries().length) {
      this.indexer.buildIndex(entries);
    }

    const indices = this.indexer.getEntriesByKey(keyword);
    return indices.map(i => this.indexer.getEntry(i)).filter(e => e !== null) as DecoratedLorebookEntry[];
  }

  /**
   * Get performance statistics
   */
  getPerformanceStats(): {
    indexerStats: ReturnType<LorebookIndexer['getIndexStats']>;
    appliedDecoratorsCount: number;
  } {
    return {
      indexerStats: this.indexer.getIndexStats(),
      appliedDecoratorsCount: this.appliedDecorators.length
    };
  }

  /**
   * Clear all caches
   */
  clearCache(): void {
    this.indexer.clearCache();
  }

  /**
   * Get statistics about decorator processing
   */
  getDecoratorStats(
    originalEntries: LorebookEntry[],
    decoratedEntries: DecoratedLorebookEntry[],
    filteredEntries: DecoratedLorebookEntry[]
  ): {
    totalEntries: number;
    entriesWithDecorators: number;
    entriesFilteredOut: number;
    uniqueDecorators: string[];
    decoratorCounts: Record<string, number>;
  } {
    const uniqueDecorators = this.parser.getAllDecoratorNames(originalEntries);
    const decoratorCounts: Record<string, number> = {};

    for (const decoratorName of uniqueDecorators) {
      decoratorCounts[decoratorName] = originalEntries.filter(entry => {
        const decorators = this.parser.parseDecorators(entry);
        return decorators.some(d => d.name === decoratorName);
      }).length;
    }

    return {
      totalEntries: originalEntries.length,
      entriesWithDecorators: decoratedEntries.filter(e => (e._parsedDecorators || []).length > 0).length,
      entriesFilteredOut: decoratedEntries.length - filteredEntries.length,
      uniqueDecorators,
      decoratorCounts
    };
  }

  /**
   * Check if entry matches decorator conditions
   */
  private checkDecorator(decorator: ParsedDecorator, context: MatchingContext): boolean {
    const evaluation = this.evaluator.evaluateDecorators([decorator], context);
    return evaluation.shouldInclude;
  }
}
