/**
 * Decorator Evaluator
 *
 * Evaluates whether lorebook decorators match the current context.
 * Implements logic for @@depth, @@activate_after, @@constant, @@position decorators.
 */

import type { ParsedDecorator } from './decorator-parser';
import type { MatchingContext } from './decorator-preprocessor';

export interface EvaluationResult {
  shouldInclude: boolean;
  reason: string;
  matchedDecorators: ParsedDecorator[];
  failedDecorators: ParsedDecorator[];
}

/**
 * Evaluate decorators against matching context
 */
export class DecoratorEvaluator {
  /**
   * Check if all decorators on an entry match the current context
   */
  evaluateDecorators(
    decorators: ParsedDecorator[],
    context: MatchingContext
  ): EvaluationResult {
    const matchedDecorators: ParsedDecorator[] = [];
    const failedDecorators: ParsedDecorator[] = [];
    let shouldInclude = true;

    // If no decorators, include the entry
    if (decorators.length === 0) {
      return {
        shouldInclude: true,
        reason: 'No decorators present',
        matchedDecorators: [],
        failedDecorators: []
      };
    }

    // Check each decorator
    for (const decorator of decorators) {
      const result = this.evaluateSingleDecorator(decorator, context);

      if (result.matches) {
        matchedDecorators.push(decorator);
      } else {
        failedDecorators.push(decorator);
        shouldInclude = false;
      }
    }

    // For an entry to be included, ALL decorators must match
    const reason = shouldInclude
      ? `All ${decorators.length} decorator(s) matched`
      : `${failedDecorators.length} of ${decorators.length} decorator(s) did not match`;

    return {
      shouldInclude,
      reason,
      matchedDecorators,
      failedDecorators
    };
  }

  /**
   * Evaluate a single decorator
   */
  private evaluateSingleDecorator(
    decorator: ParsedDecorator,
    context: MatchingContext
  ): { matches: boolean; reason: string } {
    switch (decorator.name.toLowerCase()) {
      case 'depth': {
        // @@depth:N - entry only shows at turn N
        const depth = decorator.numericValue;
        if (depth === undefined) {
          return { matches: true, reason: 'Invalid depth value' };
        }
        const matches = context.turnCount === depth;
        return {
          matches,
          reason: matches
            ? `Current turn ${context.turnCount} matches depth ${depth}`
            : `Current turn ${context.turnCount} does not match depth ${depth}`
        };
      }

      case 'activate_after': {
        // @@activate_after:N - entry shows after turn N
        const after = decorator.numericValue;
        if (after === undefined) {
          return { matches: true, reason: 'Invalid activate_after value' };
        }
        const matches = context.turnCount > after;
        return {
          matches,
          reason: matches
            ? `Current turn ${context.turnCount} is after activation turn ${after}`
            : `Current turn ${context.turnCount} is not after activation turn ${after}`
        };
      }

      case 'constant': {
        // @@constant - entry always shows
        return {
          matches: true,
          reason: 'Constant decorator always matches'
        };
      }

      case 'position': {
        // @@position:N - entry shows at scan position N
        const position = decorator.numericValue;
        if (position === undefined) {
          return { matches: true, reason: 'Invalid position value' };
        }
        // For now, we don't track scan position in context
        // This would need to be implemented in the matching logic
        return {
          matches: true,
          reason: `Position ${position} (scan position tracking not yet implemented)`
        };
      }

      case 'user': {
        // @@user:name - entry only shows for specific user
        const expectedUser = decorator.value;
        if (!expectedUser) {
          return { matches: true, reason: 'No user specified' };
        }
        // If no message history, don't filter (allow all users)
        if (!context.messageHistory || context.messageHistory.length === 0) {
          return { matches: true, reason: 'No message history - not filtering by user' };
        }
        const lastMessage = context.messageHistory[context.messageHistory.length - 1] || '';
        const matches = lastMessage.includes(expectedUser);
        return {
          matches,
          reason: matches
            ? `Last message contains user: ${expectedUser}`
            : `Last message does not contain user: ${expectedUser}`
        };
      }

      case 'char': {
        // @@char:name - entry only shows for specific character
        const expectedChar = decorator.value;
        if (!expectedChar) {
          return { matches: true, reason: 'No character specified' };
        }
        const lastMessage = context.messageHistory[context.messageHistory.length - 1] || '';
        const matches = lastMessage.includes(expectedChar);
        return {
          matches,
          reason: matches
            ? `Last message contains character: ${expectedChar}`
            : `Last message does not contain character: ${expectedChar}`
        };
      }

      default: {
        // Unknown decorator - by default, don't filter based on it
        return {
          matches: true,
          reason: `Unknown decorator ${decorator.name} - treated as match`
        };
      }
    }
  }

  /**
   * Get statistics about decorator matching
   */
  getEvaluationStats(results: EvaluationResult[]): {
    total: number;
    included: number;
    excluded: number;
    byReason: Record<string, number>;
  } {
    const stats = {
      total: results.length,
      included: 0,
      excluded: 0,
      byReason: {} as Record<string, number>
    };

    for (const result of results) {
      if (result.shouldInclude) {
        stats.included++;
      } else {
        stats.excluded++;
      }

      // Count by reason
      const reason = result.reason;
      stats.byReason[reason] = (stats.byReason[reason] || 0) + 1;
    }

    return stats;
  }
}
