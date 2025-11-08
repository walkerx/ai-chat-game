/**
 * String interning pool for memory optimization
 * Reduces memory allocation by reusing common string fragments
 */
export class StringPool {
  private pool = new Map<string, string>();
  private hitCount = 0;
  private missCount = 0;
  private currentPoolSize = 0;

  constructor(private readonly maxPoolSize: number = 5000) {}

  /**
   * Intern a string - returns cached version if exists
   * @param str String to intern
   * @returns Interned string (cached or original)
   */
  intern(str: string): string {
    // Check if already in pool
    const existing = this.pool.get(str);
    if (existing !== undefined) {
      this.hitCount++;
      return existing;
    }

    // Not in pool - add it if we have space
    if (this.currentPoolSize < this.maxPoolSize) {
      this.pool.set(str, str);
      this.currentPoolSize++;
      this.missCount++;
      return str;
    }

    // Pool is full - don't intern (fallback to original)
    this.missCount++;
    return str;
  }

  /**
   * Get interned version of string without adding if not present
   * @param str String to lookup
   * @returns Interned string or undefined if not in pool
   */
  lookup(str: string): string | undefined {
    return this.pool.get(str);
  }

  /**
   * Check if string is in pool
   * @param str String to check
   * @returns true if string is in pool
   */
  has(str: string): boolean {
    return this.pool.has(str);
  }

  /**
   * Get current pool size
   */
  get size(): number {
    return this.currentPoolSize;
  }

  /**
   * Get hit count
   */
  get hits(): number {
    return this.hitCount;
  }

  /**
   * Get miss count
   */
  get misses(): number {
    return this.missCount;
  }

  /**
   * Get total lookups (hits + misses)
   */
  get totalLookups(): number {
    return this.hitCount + this.missCount;
  }

  /**
   * Get hit rate percentage
   */
  getHitRate(): number {
    const total = this.totalLookups;
    if (total === 0) return 0;
    return (this.hitCount / total) * 100;
  }

  /**
   * Get pool statistics
   */
  getStats(): StringPoolStats {
    return {
      poolSize: this.currentPoolSize,
      maxPoolSize: this.maxPoolSize,
      hits: this.hitCount,
      misses: this.missCount,
      totalLookups: this.totalLookups,
      hitRate: Math.round(this.getHitRate() * 100) / 100
    };
  }

  /**
   * Clear the pool
   */
  clear(): void {
    this.pool.clear();
    this.currentPoolSize = 0;
    this.hitCount = 0;
    this.missCount = 0;
  }

  /**
   * Pre-populate pool with common strings
   * Useful for initializing with known frequent strings
   * @param strings Array of strings to add to pool
   */
  prePopulate(strings: string[]): void {
    for (const str of strings) {
      if (this.currentPoolSize < this.maxPoolSize) {
        if (!this.pool.has(str)) {
          this.pool.set(str, str);
          this.currentPoolSize++;
        }
      } else {
        break;
      }
    }
  }

  /**
   * Get all pooled strings (for debugging)
   */
  getAllStrings(): string[] {
    return Array.from(this.pool.keys());
  }
}

/**
 * String pool statistics
 */
export interface StringPoolStats {
  poolSize: number;
  maxPoolSize: number;
  hits: number;
  misses: number;
  totalLookups: number;
  hitRate: number;
}
