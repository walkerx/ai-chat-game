/**
 * Phase 3 - Decorator System Tests
 *
 * Tests decorator parsing, evaluation, and application.
 * Verifies @@depth, @@activate_after, @@constant, @@position, and other decorators.
 */

import { DecoratorParser } from '../preprocessing/decorator-parser';
import { DecoratorEvaluator } from '../preprocessing/decorator-evaluator';
import { DecoratorPreprocessor } from '../preprocessing/decorator-preprocessor';
import type { LorebookEntry } from '../lorebook';

describe('Decorator System', () => {
  let parser: DecoratorParser;
  let evaluator: DecoratorEvaluator;
  let preprocessor: DecoratorPreprocessor;

  beforeEach(() => {
    parser = new DecoratorParser();
    evaluator = new DecoratorEvaluator();
    preprocessor = new DecoratorPreprocessor();
  });

  describe('Decorator Parser', () => {
    it('should parse single decorator', () => {
      const entry: LorebookEntry = {
        content: '@@depth:5',
        keys: ['test'],
        enabled: true,
        insertion_order: 0,
        use_regex: false,
        constant: false
      };

      const decorators = parser.parseDecorators(entry);

      expect(decorators.length).toBe(1);
      expect(decorators[0].name).toBe('depth');
      expect(decorators[0].numericValue).toBe(5);
      expect(decorators[0].lineNumber).toBe(1);
    });

    it('should parse multiple decorators', () => {
      const entry: LorebookEntry = {
        content: '@@depth:5 @@constant @@position:10',
        keys: ['test'],
        enabled: true,
        insertion_order: 0,
        use_regex: false,
        constant: false
      };

      const decorators = parser.parseDecorators(entry);

      expect(decorators.length).toBe(3);
      expect(decorators.map(d => d.name)).toEqual(['depth', 'constant', 'position']);
      expect(decorators[0].numericValue).toBe(5);
      expect(decorators[1].booleanValue).toBe(true);
      expect(decorators[2].numericValue).toBe(10);
    });

    it('should parse decorators in content', () => {
      const entry: LorebookEntry = {
        content: 'This is a lorebook entry with @@depth:3 some decorator',
        keys: ['test'],
        enabled: true,
        insertion_order: 0,
        use_regex: false,
        constant: false
      };

      const decorators = parser.parseDecorators(entry);

      expect(decorators.length).toBe(1);
      expect(decorators[0].name).toBe('depth');
    });

    it('should extract clean content', () => {
      const entry: LorebookEntry = {
        content: 'Hello @@depth:5 world @@constant test',
        keys: ['test'],
        enabled: true,
        insertion_order: 0,
        use_regex: false,
        constant: false
      };

      const cleanContent = parser.extractCleanContent(entry);

      expect(cleanContent).toBe('Hello world test');
    });

    it('should handle decorator without value', () => {
      const entry: LorebookEntry = {
        content: '@@constant',
        keys: ['test'],
        enabled: true,
        insertion_order: 0,
        use_regex: false,
        constant: false
      };

      const decorators = parser.parseDecorators(entry);

      expect(decorators.length).toBe(1);
      expect(decorators[0].name).toBe('constant');
      expect(decorators[0].booleanValue).toBe(true);
    });

    it('should parse string value decorators', () => {
      const entry: LorebookEntry = {
        content: '@@user:Alice',
        keys: ['test'],
        enabled: true,
        insertion_order: 0,
        use_regex: false,
        constant: false
      };

      const decorators = parser.parseDecorators(entry);

      expect(decorators.length).toBe(1);
      expect(decorators[0].name).toBe('user');
      expect(decorators[0].value).toBe('Alice');
    });

    it('should get all unique decorator names', () => {
      const entries: LorebookEntry[] = [
        { content: '@@depth:5', keys: ['test1'], enabled: true, insertion_order: 0, use_regex: false, constant: false },
        { content: '@@constant', keys: ['test2'], enabled: true, insertion_order: 1, use_regex: false, constant: false },
        { content: '@@user:Bob @@depth:3', keys: ['test3'], enabled: true, insertion_order: 2, use_regex: false, constant: false }
      ];

      const names = parser.getAllDecoratorNames(entries);

      expect(names).toEqual(['constant', 'depth', 'user']);
    });
  });

  describe('Decorator Evaluator', () => {
    const createContext = (turnCount: number): any => ({
      turnCount,
      messageHistory: [],
      activeGreetingIndex: undefined,
      userIconName: undefined,
      tokenBudget: undefined,
      scanDepth: undefined,
      recursiveScanning: false
    });

    it('should evaluate depth decorator - exact match', () => {
      const decorator = parser.parseDecorators({
        content: '@@depth:5',
        keys: ['test'],
        enabled: true,
        insertion_order: 0,
        use_regex: false,
        constant: false
      })[0];
      const context = createContext(5);

      const result = evaluator.evaluateDecorators([decorator], context);

      expect(result.shouldInclude).toBe(true);
      expect(result.matchedDecorators.length).toBe(1);
    });

    it('should evaluate depth decorator - no match', () => {
      const decorator = parser.parseDecorators({
        content: '@@depth:5',
        keys: ['test'],
        enabled: true,
        insertion_order: 0,
        use_regex: false,
        constant: false
      })[0];
      const context = createContext(3);

      const result = evaluator.evaluateDecorators([decorator], context);

      expect(result.shouldInclude).toBe(false);
      expect(result.failedDecorators.length).toBe(1);
    });

    it('should evaluate activate_after decorator', () => {
      const decorator = parser.parseDecorators({
        content: '@@activate_after:5',
        keys: ['test'],
        enabled: true,
        insertion_order: 0,
        use_regex: false,
        constant: false
      })[0];

      // Turn 5 should not match (not after)
      let result = evaluator.evaluateDecorators([decorator], createContext(5));
      expect(result.shouldInclude).toBe(false);

      // Turn 6 should match (after)
      result = evaluator.evaluateDecorators([decorator], createContext(6));
      expect(result.shouldInclude).toBe(true);
    });

    it('should evaluate constant decorator', () => {
      const decorator = parser.parseDecorators({
        content: '@@constant',
        keys: ['test'],
        enabled: true,
        insertion_order: 0,
        use_regex: false,
        constant: false
      })[0];
      const context = createContext(1);

      const result = evaluator.evaluateDecorators([decorator], context);

      expect(result.shouldInclude).toBe(true);
    });

    it('should evaluate multiple decorators - all match', () => {
      const decorators = parser.parseDecorators({
        content: '@@depth:5 @@constant',
        keys: ['test'],
        enabled: true,
        insertion_order: 0,
        use_regex: false,
        constant: false
      });
      const context = createContext(5);

      const result = evaluator.evaluateDecorators(decorators, context);

      expect(result.shouldInclude).toBe(true);
      expect(result.matchedDecorators.length).toBe(2);
    });

    it('should evaluate multiple decorators - one fails', () => {
      const decorators = parser.parseDecorators({
        content: '@@depth:5 @@constant',
        keys: ['test'],
        enabled: true,
        insertion_order: 0,
        use_regex: false,
        constant: false
      });
      const context = createContext(3);

      const result = evaluator.evaluateDecorators(decorators, context);

      expect(result.shouldInclude).toBe(false);
      expect(result.matchedDecorators.length).toBe(1);
      expect(result.failedDecorators.length).toBe(1);
    });

    it('should evaluate entry without decorators', () => {
      const decorators: any[] = [];
      const context = createContext(5);

      const result = evaluator.evaluateDecorators(decorators, context);

      expect(result.shouldInclude).toBe(true);
      expect(result.reason).toBe('No decorators present');
    });
  });

  describe('Decorator Preprocessor Integration', () => {
    const createContext = (turnCount: number): any => ({
      turnCount,
      messageHistory: [],
      activeGreetingIndex: undefined,
      userIconName: undefined,
      tokenBudget: undefined,
      scanDepth: undefined,
      recursiveScanning: false
    });

    it('should extract and apply decorators', () => {
      const entries: LorebookEntry[] = [
        { content: '@@depth:5 Entry at depth 5', keys: ['test1'], enabled: true, insertion_order: 0, use_regex: false, constant: false },
        { content: '@@depth:3 Entry at depth 3', keys: ['test2'], enabled: true, insertion_order: 1, use_regex: false, constant: false },
        { content: 'Entry without decorator', keys: ['test3'], enabled: true, insertion_order: 2, use_regex: false, constant: false }
      ];

      const decorated = preprocessor.extractDecorators(entries);
      expect(decorated.length).toBe(3);
      expect(decorated[0]._parsedDecorators?.length).toBe(1);
      expect(decorated[1]._parsedDecorators?.length).toBe(1);
      expect(decorated[2]._parsedDecorators?.length).toBe(0);

      const filtered = preprocessor.applyDecorators(decorated, createContext(5));
      // Should include: depth:5, and entry without decorator
      expect(filtered.length).toBe(2);
    });

    it('should get applied decorators', () => {
      const entries: LorebookEntry[] = [
        { content: '@@depth:5 Entry', keys: ['test1'], enabled: true, insertion_order: 0, use_regex: false, constant: false },
        { content: '@@constant Entry', keys: ['test2'], enabled: true, insertion_order: 1, use_regex: false, constant: false }
      ];

      const decorated = preprocessor.extractDecorators(entries);
      preprocessor.applyDecorators(decorated, createContext(5));

      const applied = preprocessor.getAppliedDecorators();
      expect(applied).toEqual(['depth', 'constant']);
    });

    it('should get decorator statistics', () => {
      const entries: LorebookEntry[] = [
        { content: '@@depth:5 Entry', keys: ['test1'], enabled: true, insertion_order: 0, use_regex: false, constant: false },
        { content: '@@constant Entry', keys: ['test2'], enabled: true, insertion_order: 1, use_regex: false, constant: false },
        { content: 'Entry', keys: ['test3'], enabled: true, insertion_order: 2, use_regex: false, constant: false }
      ];

      const decorated = preprocessor.extractDecorators(entries);
      const filtered = preprocessor.applyDecorators(decorated, createContext(5));

      const stats = preprocessor.getDecoratorStats(entries, decorated, filtered);

      expect(stats.totalEntries).toBe(3);
      expect(stats.entriesWithDecorators).toBe(2);
      expect(stats.entriesFilteredOut).toBe(0); // All entries match at turn 5
      expect(stats.uniqueDecorators).toEqual(['constant', 'depth']);
    });

    it('should filter by activate_after', () => {
      const entries: LorebookEntry[] = [
        { content: '@@activate_after:3 Early entry', keys: ['test1'], enabled: true, insertion_order: 0, use_regex: false, constant: false },
        { content: '@@activate_after:5 Late entry', keys: ['test2'], enabled: true, insertion_order: 1, use_regex: false, constant: false }
      ];

      const decorated = preprocessor.extractDecorators(entries);
      const filtered = preprocessor.applyDecorators(decorated, createContext(4));

      // Turn 4: should include activate_after:3 (4 > 3), not activate_after:5 (4 <= 5)
      expect(filtered.length).toBe(1);
      expect(filtered[0].content).toContain('Early entry');
    });

    it('should handle position decorator', () => {
      const entry: LorebookEntry = {
        content: '@@position:10 Position entry',
        keys: ['test'],
        enabled: true,
        insertion_order: 0,
        use_regex: false,
        constant: false
      };

      const decorated = preprocessor.extractDecorators([entry]);
      const filtered = preprocessor.applyDecorators(decorated, createContext(1));

      // Position decorator currently always matches (not yet implemented)
      expect(filtered.length).toBe(1);
    });

    it('should handle user decorator', () => {
      const entries: LorebookEntry[] = [
        { content: '@@user:Alice Alice specific', keys: ['test1'], enabled: true, insertion_order: 0, use_regex: false, constant: false },
        { content: '@@user:Bob Bob specific', keys: ['test2'], enabled: true, insertion_order: 1, use_regex: false, constant: false }
      ];

      const decorated = preprocessor.extractDecorators(entries);
      // Note: user filtering not fully implemented without message history
      const filtered = preprocessor.applyDecorators(decorated, createContext(1));

      expect(filtered.length).toBe(2); // Both should match currently
    });
  });

  describe('Decorator Edge Cases', () => {
    it('should handle invalid numeric values', () => {
      const decorator = parser.parseDecorators({
        content: '@@depth:abc',
        keys: ['test'],
        enabled: true,
        insertion_order: 0,
        use_regex: false,
        constant: false
      })[0];

      expect(decorator.numericValue).toBeUndefined();
    });

    it('should handle multiple decorators on same line', () => {
      const entry: LorebookEntry = {
        content: '@@depth:1 @@constant @@position:2',
        keys: ['test'],
        enabled: true,
        insertion_order: 0,
        use_regex: false,
        constant: false
      };

      const decorators = parser.parseDecorators(entry);

      expect(decorators.length).toBe(3);
    });

    it('should handle decorator names with underscores', () => {
      const entry: LorebookEntry = {
        content: '@@my_decorator:value',
        keys: ['test'],
        enabled: true,
        insertion_order: 0,
        use_regex: false,
        constant: false
      };

      const decorators = parser.parseDecorators(entry);

      expect(decorators.length).toBe(1);
      expect(decorators[0].name).toBe('my_decorator');
    });

    it('should handle decorator values with spaces', () => {
      const entry: LorebookEntry = {
        content: '@@user:John Doe',
        keys: ['test'],
        enabled: true,
        insertion_order: 0,
        use_regex: false,
        constant: false
      };

      const decorators = parser.parseDecorators(entry);

      expect(decorators.length).toBe(1);
      expect(decorators[0].value).toBe('John Doe');
    });

    it('should track line numbers for decorators', () => {
      const entry: LorebookEntry = {
        content: 'Line 1\nLine 2\n@@depth:5',
        keys: ['test'],
        enabled: true,
        insertion_order: 0,
        use_regex: false,
        constant: false
      };

      const decorators = parser.parseDecorators(entry);

      expect(decorators.length).toBe(1);
      expect(decorators[0].lineNumber).toBe(3);
    });

    it('should handle empty entry', () => {
      const entry: LorebookEntry = {
        content: '',
        keys: ['test'],
        enabled: true,
        insertion_order: 0,
        use_regex: false,
        constant: false
      };

      const decorators = parser.parseDecorators(entry);

      expect(decorators.length).toBe(0);
    });
  });
});
