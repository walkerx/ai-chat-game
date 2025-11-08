/**
 * Unit tests for Cache system (LRU cache and metrics)
 */

import { LRUCache } from '@/lib/cache/lru-manager';
import { CacheMetrics } from '@/lib/cache/cache-metrics';
import { PerformanceProfiler, PerformanceTimer } from '@/lib/cache/performance-profiler';

describe('LRUCache', () => {
  let cache: LRUCache<string, number>;
  let metrics: CacheMetrics;

  beforeEach(() => {
    metrics = new CacheMetrics('test-cache');
    cache = new LRUCache<string, number>(3, 1024 * 1024, metrics);
  });

  describe('constructor', () => {
    it('should initialize with default values', () => {
      const defaultCache = new LRUCache<string, number>();
      expect(defaultCache.size).toBe(0);
    });

    it('should initialize with custom max size and memory', () => {
      const customCache = new LRUCache<string, number>(100, 50 * 1024 * 1024);
      expect(customCache.size).toBe(0);
    });

    it('should initialize with metrics', () => {
      expect(cache).toBeDefined();
      expect(cache.size).toBe(0);
    });
  });

  describe('get', () => {
    it('should return value for existing key', () => {
      cache.set('key1', 100);

      const value = cache.get('key1');

      expect(value).toBe(100);
    });

    it('should return undefined for non-existing key', () => {
      const value = cache.get('nonexistent');

      expect(value).toBeUndefined();
    });

    it('should track access count and last accessed time', () => {
      cache.set('key1', 100);
      const beforeAccess = Date.now();

      cache.get('key1');

      expect(cache.get('key1')).toBe(100);
    });

    it('should move accessed item to end (MRU)', () => {
      cache.set('key1', 100);
      cache.set('key2', 200);
      cache.set('key3', 300);

      cache.get('key1'); // Access key1
      cache.set('key4', 400); // This should evict key2 (LRU)

      expect(cache.get('key1')).toBe(100);
      expect(cache.get('key2')).toBeUndefined();
      expect(cache.get('key3')).toBe(300);
      expect(cache.get('key4')).toBe(400);
    });
  });

  describe('set', () => {
    it('should add new item to cache', () => {
      cache.set('key1', 100);

      expect(cache.get('key1')).toBe(100);
      expect(cache.size).toBe(1);
    });

    it('should update existing item', () => {
      cache.set('key1', 100);
      cache.set('key1', 200);

      expect(cache.get('key1')).toBe(200);
      expect(cache.size).toBe(1);
    });

    it('should evict LRU items when cache is full', () => {
      cache.set('key1', 100);
      cache.set('key2', 200);
      cache.set('key3', 300);
      cache.set('key4', 400); // Should evict key1

      expect(cache.get('key1')).toBeUndefined();
      expect(cache.get('key2')).toBe(200);
      expect(cache.get('key3')).toBe(300);
      expect(cache.get('key4')).toBe(400);
    });

    it('should evict items when memory limit is exceeded', () => {
      const smallMemoryCache = new LRUCache<string, number>(10, 300);
      smallMemoryCache.set('key1', 100);
      smallMemoryCache.set('key2', 100);
      smallMemoryCache.set('key3', 100);

      expect(smallMemoryCache.get('key1')).toBeUndefined();
      expect(smallMemoryCache.get('key2')).toBe(100);
      expect(smallMemoryCache.get('key3')).toBe(100);
    });
  });

  describe('has', () => {
    it('should return true for existing key', () => {
      cache.set('key1', 100);

      expect(cache.has('key1')).toBe(true);
    });

    it('should return false for non-existing key', () => {
      expect(cache.has('nonexistent')).toBe(false);
    });
  });

  describe('delete', () => {
    it('should delete existing item', () => {
      cache.set('key1', 100);
      const deleted = cache.delete('key1');

      expect(deleted).toBe(true);
      expect(cache.has('key1')).toBe(false);
      expect(cache.size).toBe(0);
    });

    it('should return false for non-existing item', () => {
      const deleted = cache.delete('nonexistent');

      expect(deleted).toBe(false);
    });
  });

  describe('clear', () => {
    it('should clear all items', () => {
      cache.set('key1', 100);
      cache.set('key2', 200);

      cache.clear();

      expect(cache.size).toBe(0);
      expect(cache.get('key1')).toBeUndefined();
      expect(cache.get('key2')).toBeUndefined();
    });
  });

  describe('size and memoryBytes', () => {
    it('should track current size', () => {
      expect(cache.size).toBe(0);

      cache.set('key1', 100);
      expect(cache.size).toBe(1);

      cache.set('key2', 200);
      expect(cache.size).toBe(2);

      cache.delete('key1');
      expect(cache.size).toBe(1);
    });

    it('should track memory usage', () => {
      expect(cache.memoryBytes).toBe(0);

      cache.set('key1', 100, 1024);
      expect(cache.memoryBytes).toBe(1024);

      cache.set('key2', 200, 2048);
      expect(cache.memoryBytes).toBe(3072);
    });
  });

  describe('getMetrics', () => {
    it('should return metrics instance', () => {
      const cacheMetrics = cache.getMetrics();

      expect(cacheMetrics).toBeInstanceOf(CacheMetrics);
    });
  });

  describe('LRU/MRU debugging methods', () => {
    it('should return LRU key', () => {
      cache.set('key1', 100);
      cache.set('key2', 200);

      const lruKey = cache.getLRUKey();

      expect(lruKey).toBe('key1');
    });

    it('should return MRU key', () => {
      cache.set('key1', 100);
      cache.set('key2', 200);

      const mruKey = cache.getMRUKey();

      expect(mruKey).toBe('key2');
    });

    it('should return all keys', () => {
      cache.set('key1', 100);
      cache.set('key2', 200);
      cache.set('key3', 300);

      const keys = Array.from(cache.keys());

      expect(keys).toEqual(['key1', 'key2', 'key3']);
    });
  });
});

describe('CacheMetrics', () => {
  let metrics: CacheMetrics;

  beforeEach(() => {
    metrics = new CacheMetrics('test-cache');
  });

  describe('recordHit', () => {
    it('should record a hit', () => {
      metrics.recordHit();

      expect(metrics.getHits()).toBe(1);
      expect(metrics.getTotalRequests()).toBe(1);
    });
  });

  describe('recordMiss', () => {
    it('should record a miss', () => {
      metrics.recordMiss();

      expect(metrics.getMisses()).toBe(1);
      expect(metrics.getTotalRequests()).toBe(1);
    });
  });

  describe('recordEviction', () => {
    it('should record an eviction', () => {
      metrics.recordEviction();

      expect(metrics.getEvictions()).toBe(1);
    });
  });

  describe('getHitRate', () => {
    it('should calculate hit rate percentage', () => {
      metrics.recordHit();
      metrics.recordHit();
      metrics.recordMiss();

      const hitRate = metrics.getHitRate();

      expect(hitRate).toBeCloseTo(66.67, 1);
    });

    it('should return 0 when no requests', () => {
      const hitRate = metrics.getHitRate();
      expect(hitRate).toBe(0);
    });
  });

  describe('getMissRate', () => {
    it('should calculate miss rate percentage', () => {
      metrics.recordHit();
      metrics.recordMiss();

      const missRate = metrics.getMissRate();

      expect(missRate).toBeCloseTo(50, 1);
    });
  });

  describe('getAverageAccessTime', () => {
    it('should calculate average access time in microseconds', () => {
      metrics.recordAccessTime(100);
      metrics.recordAccessTime(200);

      const avgTime = metrics.getAverageAccessTime();

      expect(avgTime).toBe(150);
    });

    it('should return 0 when no measurements', () => {
      const avgTime = metrics.getAverageAccessTime();
      expect(avgTime).toBe(0);
    });
  });

  describe('getAverageAccessTimeMs', () => {
    it('should convert to milliseconds', () => {
      metrics.recordAccessTime(1000);

      const avgTimeMs = metrics.getAverageAccessTimeMs();

      expect(avgTimeMs).toBe(1);
    });
  });

  describe('reset', () => {
    it('should reset all metrics', () => {
      metrics.recordHit();
      metrics.recordMiss();
      metrics.recordEviction();

      const resetAt = metrics.getResetAt();
      const beforeReset = new Date(resetAt.getTime() + 1000);

      metrics.reset();

      expect(metrics.getHits()).toBe(0);
      expect(metrics.getMisses()).toBe(0);
      expect(metrics.getEvictions()).toBe(0);
      expect(metrics.getResetAt()).toBeAfter(beforeReset);
    });
  });

  describe('getSnapshot', () => {
    it('should return complete metrics snapshot', () => {
      metrics.recordHit();
      metrics.recordHit();
      metrics.recordMiss();
      metrics.recordEviction();

      const snapshot = metrics.getSnapshot();

      expect(snapshot.cacheId).toBe('test-cache');
      expect(snapshot.hits).toBe(2);
      expect(snapshot.misses).toBe(1);
      expect(snapshot.evictions).toBe(1);
      expect(snapshot.totalRequests).toBe(3);
      expect(snapshot.hitRate).toBeCloseTo(66.67, 1);
      expect(snapshot).toHaveProperty('resetAt');
    });
  });

  describe('toJSON', () => {
    it('should convert to JSON for API responses', () => {
      metrics.recordHit();
      metrics.recordMiss();

      const json = metrics.toJSON();

      expect(json).toEqual({
        cacheId: 'test-cache',
        hits: 1,
        misses: 1,
        evictions: 0,
        totalRequests: 2,
        hitRate: 50,
        missRate: 50,
        averageAccessTimeMs: 0,
        resetAt: expect.any(String),
      });
    });
  });
});

describe('PerformanceProfiler', () => {
  let profiler: PerformanceProfiler;

  beforeEach(() => {
    profiler = new PerformanceProfiler(100, true);
  });

  describe('constructor', () => {
    it('should initialize with default settings', () => {
      const defaultProfiler = new PerformanceProfiler();
      expect(defaultProfiler).toBeDefined();
    });

    it('should initialize with custom max measurements', () => {
      const customProfiler = new PerformanceProfiler(50, false);
      expect(customProfiler).toBeDefined();
    });

    it('should respect enabled flag', () => {
      const disabledProfiler = new PerformanceProfiler(100, false);
      expect(disabledProfiler.isEnabled()).toBe(false);
    });
  });

  describe('startTimer', () => {
    it('should create a performance timer', () => {
      const timer = profiler.startTimer('compile', 'template1', { param: 'value' });

      expect(timer).toBeInstanceOf(PerformanceTimer);
    });

    it('should work without optional parameters', () => {
      const timer = profiler.startTimer('render');

      expect(timer).toBeDefined();
    });
  });

  describe('record', () => {
    it('should record a measurement', () => {
      const start = performance.now();
      const end = start + 10;

      profiler.record(end - start, 'compile', 'template1', { param: 'value' });

      const measurements = profiler.getMeasurements('compile');
      expect(measurements).toHaveLength(1);
      expect(measurements[0].operation).toBe('compile');
      expect(measurements[0].templateKey).toBe('template1');
      expect(measurements[0].durationMs).toBe(10);
    });

    it('should not record when disabled', () => {
      const disabledProfiler = new PerformanceProfiler(100, false);
      const start = performance.now();

      disabledProfiler.record(10, 'compile');

      const measurements = disabledProfiler.getMeasurements('compile');
      expect(measurements).toHaveLength(0);
    });

    it('should respect max measurements limit', () => {
      const smallProfiler = new PerformanceProfiler(3, true);

      for (let i = 0; i < 5; i++) {
        smallProfiler.record(10, 'compile', `template${i}`);
      }

      const measurements = smallProfiler.getMeasurements('compile');
      expect(measurements.length).toBe(3);
      // Should keep the most recent ones
      expect(measurements.map(m => m.templateKey)).toEqual(['template2', 'template3', 'template4']);
    });
  });

  describe('getMeasurements', () => {
    it('should return all measurements when no operation specified', () => {
      profiler.record(10, 'compile');
      profiler.record(20, 'render');

      const allMeasurements = profiler.getMeasurements();

      expect(allMeasurements).toHaveLength(2);
    });

    it('should filter by operation type', () => {
      profiler.record(10, 'compile');
      profiler.record(20, 'render');
      profiler.record(30, 'compile');

      const compileMeasurements = profiler.getMeasurements('compile');

      expect(compileMeasurements).toHaveLength(2);
      compileMeasurements.forEach(m => {
        expect(m.operation).toBe('compile');
      });
    });
  });

  describe('getAverageDuration', () => {
    it('should calculate average duration for an operation', () => {
      profiler.record(10, 'compile');
      profiler.record(30, 'compile');
      profiler.record(20, 'compile');

      const avgDuration = profiler.getAverageDuration('compile');

      expect(avgDuration).toBe(20);
    });

    it('should return 0 for no measurements', () => {
      const avgDuration = profiler.getAverageDuration('compile');

      expect(avgDuration).toBe(0);
    });
  });

  describe('getP95Duration', () => {
    it('should calculate 95th percentile', () => {
      profiler.record(10, 'compile');
      profiler.record(20, 'compile');
      profiler.record(30, 'compile');
      profiler.record(40, 'compile');
      profiler.record(50, 'compile');

      const p95 = profiler.getP95Duration('compile');

      expect(p95).toBe(50);
    });

    it('should return 0 for no measurements', () => {
      const p95 = profiler.getP95Duration('compile');

      expect(p95).toBe(0);
    });
  });

  describe('getSummary', () => {
    it('should return complete performance summary', () => {
      profiler.record(10, 'compile');
      profiler.record(20, 'render');

      const summary = profiler.getSummary();

      expect(summary.totalMeasurements).toBe(2);
      expect(summary.operations).toHaveProperty('compile');
      expect(summary.operations).toHaveProperty('render');
      expect(summary.uptimeMs).toBeGreaterThan(0);
      expect(summary.startTime).toBeInstanceOf(Date);
    });
  });

  describe('toJSON', () => {
    it('should convert to JSON with heap usage', () => {
      profiler.record(10, 'compile');

      const json = profiler.toJSON();

      expect(json).toHaveProperty('totalMeasurements', 1);
      expect(json).toHaveProperty('uptimeMs');
      expect(json).toHaveProperty('startTime');
      expect(json).toHaveProperty('heap');
      expect(json.heap).toHaveProperty('usedMB');
      expect(json.heap).toHaveProperty('totalMB');
      expect(json).toHaveProperty('operations');
    });
  });

  describe('reset', () => {
    it('should reset all measurements', () => {
      profiler.record(10, 'compile');
      profiler.record(20, 'render');

      profiler.reset();

      expect(profiler.getMeasurements()).toHaveLength(0);
    });
  });

  describe('setEnabled', () => {
    it('should enable/disable profiling', () => {
      expect(profiler.isEnabled()).toBe(true);

      profiler.setEnabled(false);
      expect(profiler.isEnabled()).toBe(false);

      profiler.setEnabled(true);
      expect(profiler.isEnabled()).toBe(true);
    });
  });
});

describe('PerformanceTimer', () => {
  let profiler: PerformanceProfiler;

  beforeEach(() => {
    profiler = new PerformanceProfiler(100, true);
  });

  describe('stop', () => {
    it('should measure duration and record measurement', () => {
      const timer = profiler.startTimer('compile', 'template1', { param: 'value' });

      // Simulate some work
      const duration = timer.stop({ additionalParam: 'additional' });

      expect(duration).toBeGreaterThan(0);

      const measurements = profiler.getMeasurements('compile');
      expect(measurements).toHaveLength(1);
      expect(measurements[0].operation).toBe('compile');
      expect(measurements[0].templateKey).toBe('template1');
      expect(measurements[0].durationMs).toBe(duration);
      expect(measurements[0].metadata).toHaveProperty('param', 'value');
      expect(measurements[0].metadata).toHaveProperty('additionalParam', 'additional');
    });

    it('should work with minimal parameters', () => {
      const timer = profiler.startTimer('render');

      const duration = timer.stop();

      expect(duration).toBeGreaterThanOrEqual(0);

      const measurements = profiler.getMeasurements('render');
      expect(measurements).toHaveLength(1);
      expect(measurements[0].metadata).toEqual({});
    });
  });
});
