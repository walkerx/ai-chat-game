/**
 * Cache performance and usage statistics
 */
export class CacheMetrics {
  private hits = 0;
  private misses = 0;
  private evictions = 0;
  private totalRequests = 0;
  private totalAccessTime = 0; // in microseconds
  private resetAt: Date;

  constructor(private cacheId: string = 'default') {
    this.resetAt = new Date();
  }

  /**
   * Record a cache hit
   */
  recordHit(): void {
    this.hits++;
    this.totalRequests++;
  }

  /**
   * Record a cache miss
   */
  recordMiss(): void {
    this.misses++;
    this.totalRequests++;
  }

  /**
   * Record a cache eviction
   */
  recordEviction(): void {
    this.evictions++;
  }

  /**
   * Record access time for performance tracking
   * @param accessTimeMicros Access time in microseconds
   */
  recordAccessTime(accessTimeMicros: number): void {
    this.totalAccessTime += accessTimeMicros;
  }

  /**
   * Get cache hit rate percentage
   */
  getHitRate(): number {
    if (this.totalRequests === 0) return 0;
    return (this.hits / this.totalRequests) * 100;
  }

  /**
   * Get cache miss rate percentage
   */
  getMissRate(): number {
    if (this.totalRequests === 0) return 0;
    return (this.misses / this.totalRequests) * 100;
  }

  /**
   * Get total hits
   */
  getHits(): number {
    return this.hits;
  }

  /**
   * Get total misses
   */
  getMisses(): number {
    return this.misses;
  }

  /**
   * Get total evictions
   */
  getEvictions(): number {
    return this.evictions;
  }

  /**
   * Get total requests
   */
  getTotalRequests(): number {
    return this.totalRequests;
  }

  /**
   * Get average access time in microseconds
   */
  getAverageAccessTime(): number {
    if (this.totalRequests === 0) return 0;
    return this.totalAccessTime / this.totalRequests;
  }

  /**
   * Get average access time in milliseconds
   */
  getAverageAccessTimeMs(): number {
    return this.getAverageAccessTime() / 1000;
  }

  /**
   * Get reset timestamp
   */
  getResetAt(): Date {
    return this.resetAt;
  }

  /**
   * Reset all metrics
   */
  reset(): void {
    this.hits = 0;
    this.misses = 0;
    this.evictions = 0;
    this.totalRequests = 0;
    this.totalAccessTime = 0;
    this.resetAt = new Date();
  }

  /**
   * Get complete metrics snapshot
   */
  getSnapshot(): CacheMetricsSnapshot {
    return {
      cacheId: this.cacheId,
      hits: this.hits,
      misses: this.misses,
      evictions: this.evictions,
      totalRequests: this.totalRequests,
      hitRate: this.getHitRate(),
      missRate: this.getMissRate(),
      averageAccessTimeMs: this.getAverageAccessTimeMs(),
      resetAt: this.resetAt
    };
  }

  /**
   * Convert metrics to JSON for API responses
   */
  toJSON(): Record<string, any> {
    return {
      cacheId: this.cacheId,
      hits: this.hits,
      misses: this.misses,
      evictions: this.evictions,
      totalRequests: this.totalRequests,
      hitRate: Math.round(this.getHitRate() * 100) / 100,
      missRate: Math.round(this.getMissRate() * 100) / 100,
      averageAccessTimeMs: Math.round(this.getAverageAccessTimeMs() * 100) / 100,
      resetAt: this.resetAt.toISOString()
    };
  }
}

/**
 * Snapshot of cache metrics for reporting
 */
export interface CacheMetricsSnapshot {
  cacheId: string;
  hits: number;
  misses: number;
  evictions: number;
  totalRequests: number;
  hitRate: number;
  missRate: number;
  averageAccessTimeMs: number;
  resetAt: Date;
}
