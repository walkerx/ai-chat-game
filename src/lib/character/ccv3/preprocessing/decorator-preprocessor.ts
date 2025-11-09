/**
 * Decorator Preprocessor - Stub Implementation
 *
 * This is a stub implementation for Phase 1.
 * Full decorator support will be implemented in Phase 3.
 *
 * Extracts and processes @@decorator syntax from lorebook entries.
 */

import type { LorebookEntry } from '../lorebook';

export interface DecoratedLorebookEntry extends LorebookEntry {
  _decorators?: LorebookDecorator[];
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
}

/**
 * Decorator Preprocessor
 *
 * Placeholder implementation for Phase 1.
 * Returns entries unchanged to maintain compatibility.
 */
export class DecoratorPreprocessor {
  /**
   * Extract decorators from lorebook entries (stub for Phase 1)
   */
  extractDecorators(entries: LorebookEntry[]): LorebookEntry[] {
    // Phase 1: Return entries unchanged
    // Full implementation in Phase 3
    return entries;
  }

  /**
   * Apply decorators to filter entries (stub for Phase 1)
   */
  applyDecorators(
    entries: LorebookEntry[],
    context: MatchingContext
  ): LorebookEntry[] {
    // Phase 1: Return all entries unchanged
    // Full implementation in Phase 3
    return entries;
  }

  /**
   * Get list of applied decorators (stub for Phase 1)
   */
  getAppliedDecorators(): string[] {
    // Phase 1: No decorators applied
    return [];
  }

  /**
   * Check if entry matches decorator conditions (stub for Phase 1)
   */
  private checkDecorator(decorator: LorebookDecorator, context: MatchingContext): boolean {
    // Phase 1: All decorators match
    return true;
  }
}
