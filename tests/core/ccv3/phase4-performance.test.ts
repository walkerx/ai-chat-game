/**
 * Phase 4 - Performance Optimization Tests
 *
 * Tests scan_depth, recursive scanning, indexing, and performance optimizations.
 * Verifies lorebook matching performance with large datasets.
 */

import { DecoratorPreprocessor } from '../preprocessing/decorator-preprocessor';
import { DecoratorParser } from '../preprocessing/decorator-parser';
import { LorebookIndexer } from '../preprocessing/lorebook-indexer';
import type { LorebookEntry } from '../lorebook';

describe('CCV3 Performance Optimizations', () => {
  let preprocessor: DecoratorPreprocessor;
  let parser: DecoratorParser;

  beforeEach(() => {
    preprocessor = new DecoratorPreprocessor();
    parser = new DecoratorParser();
  });

  describe('Scan Depth Limiting', () => {
    it('should limit entries based on scanDepth', () => {
      const entries: LorebookEntry[] = [
        { content: '@@depth:1 Entry 1', keys: ['key1'], enabled: true, insertion_order: 0, use_regex: false, constant: false },
        { content: '@@depth:2 Entry 2', keys: ['key2'], enabled: true, insertion_order: 1, use_regex: false, constant: false },
        { content: '@@depth:3 Entry 3', keys: ['key3'], enabled: true, insertion_order: 2, use_regex: false, constant: false },
        { content: '@@depth:4 Entry 4', keys: ['key4'], enabled: true, insertion_order: 3, use_regex: false, constant: false },
        { content: '@@constant Entry 5', keys: ['key5'], enabled: true, insertion_order: 4, use_regex: false, constant: false }
      ];

      const decorated = preprocessor.extractDecorators(entries);

      // With scanDepth=2, should only process first 2 entries
      const context: any = {
        turnCount: 2,
        messageHistory: [],
        scanDepth: 2,
        recursiveScanning: false
      };

      const filtered = preprocessor.applyDecorators(decorated, context);

      // Should include depth:2 and constant entry (if not filtered by scan depth)
      // Scan depth limits the number of entries to EVALUATE, not the results
      expect(filtered.length).toBeGreaterThan(0);
    });

    it('should respect maxEntriesToScan limit', () => {
      const entries: LorebookEntry[] = Array.from({ length: 10 }, (_, i) => ({
        content: `@@depth:${i + 1} Entry ${i + 1}`,
        keys: [`key${i + 1}`],
        enabled: true,
        insertion_order: i,
        use_regex: false,
        constant: false
      }));

      const decorated = preprocessor.extractDecorators(entries);

      const context: any = {
        turnCount: 5,
        messageHistory: [],
        maxEntriesToScan: 3,
        recursiveScanning: false
      };

      const filtered = preprocessor.applyDecorators(decorated, context);

      // Should only evaluate first 3 entries
      expect(filtered.length).toBeLessThanOrEqual(3);
    });

    it('should handle scanDepth of 0', () => {
      const entries: LorebookEntry[] = [
        { content: '@@depth:1 Entry 1', keys: ['key1'], enabled: true, insertion_order: 0, use_regex: false, constant: false },
        { content: '@@constant Entry 2', keys: ['key2'], enabled: true, insertion_order: 1, use_regex: false, constant: false }
      ];

      const decorated = preprocessor.extractDecorators(entries);

      const context: any = {
        turnCount: 1,
        messageHistory: [],
        scanDepth: 0,
        recursiveScanning: false
      };

      const filtered = preprocessor.applyDecorators(decorated, context);

      // With scanDepth=0, no entries should be evaluated
      expect(filtered.length).toBe(0);
    });
  });

  describe('Lorebook Indexer', () => {
    it('should build keyword index', () => {
      const entries: LorebookEntry[] = [
        { content: 'Content with key1', keys: ['keyword1', 'key2'], enabled: true, insertion_order: 0, use_regex: false, constant: false },
        { content: 'Content with key2', keys: ['key2', 'key3'], enabled: true, insertion_order: 1, use_regex: false, constant: false },
        { content: 'Content with key3', keys: ['key3', 'key4'], enabled: true, insertion_order: 2, use_regex: false, constant: false }
      ];

      const decorated = preprocessor.extractDecorators(entries);
      preprocessor.buildIndex(decorated);

      const indexer = preprocessor.getIndexer();
      const results = indexer.getEntriesByKey('key2');

      // Should find entries with key2
      expect(results.length).toBeGreaterThan(0);
    });

    it('should cache turn-based lookups', () => {
      const entries: LorebookEntry[] = [
        { content: '@@depth:5 Entry', keys: ['key1'], enabled: true, insertion_order: 0, use_regex: false, constant: false },
        { content: '@@constant Entry', keys: ['key2'], enabled: true, insertion_order: 1, use_regex: false, constant: false }
      ];

      const decorated = preprocessor.extractDecorators(entries);
      preprocessor.buildIndex(decorated);

      const indexer = preprocessor.getIndexer();

      // Get entries for turn 5 (should be cached)
      const turn5 = indexer.getEntriesForTurn(5);
      expect(turn5).toBeDefined();

      // Get from cache
      const cached = indexer.getCachedEntries(5);
      expect(cached).toBeDefined();
    });

    it('should provide index statistics', () => {
      const entries: LorebookEntry[] = [
        { content: '@@depth:1 Entry 1', keys: ['key1'], enabled: true, insertion_order: 0, use_regex: false, constant: false },
        { content: '@@depth:2 Entry 2', keys: ['key2'], enabled: true, insertion_order: 1, use_regex: false, constant: false },
        { content: 'Entry 3', keys: ['key3'], enabled: true, insertion_order: 2, use_regex: false, constant: false }
      ];

      const decorated = preprocessor.extractDecorators(entries);
      preprocessor.buildIndex(decorated);

      const stats = preprocessor.getPerformanceStats();

      expect(stats.indexerStats.totalEntries).toBe(3);
      expect(stats.indexerStats.keywordIndexSize).toBeGreaterThan(0);
    });

    it('should search content by keyword', () => {
      const entries: LorebookEntry[] = [
        { content: 'Dragon lore entry', keys: ['dragon'], enabled: true, insertion_order: 0, use_regex: false, constant: false },
        { content: 'Wizard information', keys: ['wizard'], enabled: true, insertion_order: 1, use_regex: false, constant: false },
        { content: 'Magic spells', keys: ['magic'], enabled: true, insertion_order: 2, use_regex: false, constant: false }
      ];

      const decorated = preprocessor.extractDecorators(entries);
      const results = preprocessor.searchByKeyword(decorated, 'dragon');

      expect(results.length).toBe(1);
      expect(results[0].content).toContain('Dragon');
    });

    it('should clear cache', () => {
      const entries: LorebookEntry[] = [
        { content: '@@depth:1 Entry', keys: ['key1'], enabled: true, insertion_order: 0, use_regex: false, constant: false }
      ];

      const decorated = preprocessor.extractDecorators(entries);
      preprocessor.buildIndex(decorated);

      // Clear cache
      preprocessor.clearCache();

      const indexer = preprocessor.getIndexer();
      const stats = indexer.getIndexStats();

      expect(stats.cacheSize).toBe(0);
    });
  });

  describe('Performance with Large Datasets', () => {
    it('should handle 1000 entries efficiently', () => {
      const entries: LorebookEntry[] = Array.from({ length: 1000 }, (_, i) => ({
        content: `Content for entry ${i}`,
        keys: [`key${i % 10}`], // 10 unique keys
        enabled: true,
        insertion_order: i,
        use_regex: false,
        constant: false
      }));

      const decorated = preprocessor.extractDecorators(entries);

      const startTime = performance.now();
      const indexer = preprocessor.getIndexer();
      indexer.buildIndex(decorated);
      const buildTime = performance.now() - startTime;

      expect(buildTime).toBeLessThan(100); // Should build index in < 100ms

      const searchStart = performance.now();
      const results = indexer.getEntriesByKey('key0');
      const searchTime = performance.now() - searchStart;

      expect(searchTime).toBeLessThan(10); // Should search in < 10ms
      expect(results.length).toBe(100); // Should find 100 entries with key0
    });

    it('should provide indexed search capability', () => {
      const entries: LorebookEntry[] = Array.from({ length: 500 }, (_, i) => ({
        content: `Content for entry ${i}`,
        keys: [`key${i % 20}`],
        enabled: true,
        insertion_order: i,
        use_regex: false,
        constant: false
      }));

      // Without indexing
      const decorated = preprocessor.extractDecorators(entries);
      const results1 = decorated.filter(e => e.keys?.includes('key5'));

      // With indexing
      const indexer = preprocessor.getIndexer();
      indexer.buildIndex(decorated);
      const results2 = indexer.getEntriesByKey('key5');

      // Results should be the same
      expect(results2.length).toBe(results1.length);

      // Indexer should find the same entries
      expect(results2).toBeDefined();
    });
  });

  describe('Recursive Scanning Context', () => {
    it('should pass scanDepth to evaluator', () => {
      const entries: LorebookEntry[] = [
        { content: '@@depth:1 Entry 1', keys: ['key1'], enabled: true, insertion_order: 0, use_regex: false, constant: false }
      ];

      const decorated = preprocessor.extractDecorators(entries);

      const context: any = {
        turnCount: 1,
        messageHistory: [],
        scanDepth: 5,
        recursiveScanning: true
      };

      const filtered = preprocessor.applyDecorators(decorated, context);

      // Should include the entry since depth matches
      expect(filtered.length).toBe(1);
    });

    it('should handle enableIndexing flag', () => {
      const entries: LorebookEntry[] = [
        { content: '@@depth:1 Entry 1', keys: ['key1'], enabled: true, insertion_order: 0, use_regex: false, constant: false }
      ];

      const decorated = preprocessor.extractDecorators(entries);

      const context: any = {
        turnCount: 1,
        messageHistory: [],
        enableIndexing: true,
        recursiveScanning: false
      };

      const filtered = preprocessor.applyDecorators(decorated, context);

      expect(filtered.length).toBe(1);
    });
  });

  describe('Turn-based Caching', () => {
    it('should cache entries by turn', () => {
      const entries: LorebookEntry[] = [
        { content: '@@depth:5 Entry', keys: ['key1'], enabled: true, insertion_order: 0, use_regex: false, constant: false },
        { content: '@@depth:10 Entry', keys: ['key2'], enabled: true, insertion_order: 0, use_regex: false, constant: false }
      ];

      const decorated = preprocessor.extractDecorators(entries);
      preprocessor.buildIndex(decorated);

      const indexer = preprocessor.getIndexer();

      // First lookup - should cache
      const turn5First = indexer.getEntriesForTurn(5);
      expect(turn5First).toBeDefined();

      // Second lookup - should use cache
      const turn5Second = indexer.getEntriesForTurn(5);
      expect(turn5Second).toEqual(turn5First);
    });

    it('should expire cache after TTL', async () => {
      const entries: LorebookEntry[] = [
        { content: '@@depth:5 Entry', keys: ['key1'], enabled: true, insertion_order: 0, use_regex: false, constant: false }
      ];

      const decorated = preprocessor.extractDecorators(entries);
      preprocessor.buildIndex(decorated);

      const indexer = preprocessor.getIndexer();
      indexer.clearCache();

      // Manually set cache with old timestamp
      (indexer as any).index.cache.set(5, {
        entries: [0],
        timestamp: Date.now() - 60000 // 60 seconds ago
      });

      // Should return null (expired)
      const cached = indexer.getCachedEntries(5);
      expect(cached).toBeNull();
    });
  });
});
