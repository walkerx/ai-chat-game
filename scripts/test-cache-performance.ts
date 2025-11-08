#!/usr/bin/env ts-node

/**
 * Cache Performance Test Script
 *
 * Tests LRU cache performance by:
 * 1. Performing 1000 cache operations
 * 2. Measuring cache hit rate
 * 3. Validating 90%+ hit rate requirement (SC-004)
 *
 * Usage: npx ts-node scripts/test-cache-performance.ts
 */

import { LRUCache } from '../src/lib/cache/lru-manager';
import { CacheMetrics } from '../src/lib/cache/cache-metrics';

interface TestResult {
  totalOperations: number;
  cacheHits: number;
  cacheMisses: number;
  hitRate: number;
  firstAccessTime: number;
  averageHitTime: number;
  averageMissTime: number;
}

function runCachePerformanceTest(): TestResult {
  console.log('🚀 Starting LRU Cache Performance Test...\n');

  const cache = new LRUCache<string, string>(100, 1024 * 1024);
  const metrics = new CacheMetrics('test-cache');

  const totalOperations = 1000;
  const testData: string[] = [];
  const operationTimes: number[] = [];
  let cacheHits = 0;
  let cacheMisses = 0;

  // Generate test data
  for (let i = 0; i < 50; i++) {
    testData.push(`test-key-${i}`);
  }

  console.log(`📊 Running ${totalOperations} cache operations...\n`);

  // Phase 1: Warm up cache (first accesses will be misses)
  for (let i = 0; i < 50; i++) {
    const startTime = performance.now();
    const value = cache.get(testData[i]);
    const endTime = performance.now();

    operationTimes.push(endTime - startTime);

    if (value) {
      cacheHits++;
    } else {
      cacheMisses++;
      // Set the value for future hits
      cache.set(testData[i], `value-${i}`, 1024);
    }
  }

  // Phase 2: Access cached items (should be all hits)
  for (let i = 0; i < totalOperations - 50; i++) {
    const key = testData[i % 50];
    const startTime = performance.now();
    const value = cache.get(key);
    const endTime = performance.now();

    operationTimes.push(endTime - startTime);

    if (value) {
      cacheHits++;
    } else {
      cacheMisses++;
    }

    // Progress indicator
    if ((i + 51) % 100 === 0) {
      const progress = Math.round(((i + 51) / totalOperations) * 100);
      console.log(`  ✓ Completed ${i + 51}/${totalOperations} operations (${progress}%)`);
    }
  }

  // Calculate metrics
  const hitRate = (cacheHits / (cacheHits + cacheMisses)) * 100;
  const firstAccessTime = operationTimes[0];
  const hitTimes = operationTimes.slice(50);
  const missTimes = operationTimes.slice(0, 50);

  const averageHitTime = hitTimes.length > 0
    ? hitTimes.reduce((a, b) => a + b, 0) / hitTimes.length
    : 0;

  const averageMissTime = missTimes.length > 0
    ? missTimes.reduce((a, b) => a + b, 0) / missTimes.length
    : 0;

  const result: TestResult = {
    totalOperations,
    cacheHits,
    cacheMisses,
    hitRate,
    firstAccessTime,
    averageHitTime,
    averageMissTime,
  };

  return result;
}

function printTestResults(result: TestResult): void {
  console.log('\n' + '='.repeat(60));
  console.log('📈 LRU CACHE PERFORMANCE TEST RESULTS');
  console.log('='.repeat(60));

  console.log('\n📊 Operation Statistics:');
  console.log(`  Total Operations:  ${result.totalOperations.toLocaleString()}`);
  console.log(`  Cache Hits:        ${result.cacheHits.toLocaleString()}`);
  console.log(`  Cache Misses:      ${result.cacheMisses.toLocaleString()}`);

  console.log('\n⚡ Performance Metrics:');
  console.log(`  Cache Hit Rate:    ${result.hitRate.toFixed(2)}%`);
  console.log(`  First Access:      ${result.firstAccessTime.toFixed(4)}ms`);
  console.log(`  Avg Hit Time:      ${result.averageHitTime.toFixed(4)}ms`);
  console.log(`  Avg Miss Time:     ${result.averageMissTime.toFixed(4)}ms`);

  if (result.averageHitTime > 0 && result.averageMissTime > 0) {
    const speedup = result.averageMissTime / result.averageHitTime;
    console.log(`  Speedup:           ${speedup.toFixed(2)}x faster for cached items`);
  }

  console.log('\n✅ Test Results:');
  if (result.hitRate >= 90) {
    console.log(`  ✓ Cache hit rate (${result.hitRate.toFixed(2)}%) meets 90%+ requirement (SC-004)`);
  } else {
    console.log(`  ✗ Cache hit rate (${result.hitRate.toFixed(2)}%) BELOW 90% requirement (SC-004)`);
  }

  if (result.averageHitTime < result.averageMissTime) {
    console.log(`  ✓ Cache hits are faster than misses`);
  } else {
    console.log(`  ✗ Cache hits are NOT faster than misses`);
  }

  console.log('\n' + '='.repeat(60) + '\n');
}

function main(): void {
  try {
    const result = runCachePerformanceTest();
    printTestResults(result);

    // Exit with appropriate code
    if (result.hitRate >= 90) {
      console.log('🎉 All tests passed!');
      process.exit(0);
    } else {
      console.log('❌ Tests failed: Cache hit rate below 90%');
      process.exit(1);
    }
  } catch (error) {
    console.error('\n❌ Test failed with error:', error);
    process.exit(1);
  }
}

// Run the test
main();

