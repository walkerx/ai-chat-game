import { CacheMetrics } from './cache-metrics';

/**
 * Node for doubly-linked list to track LRU order
 */
interface CacheNode<K, V> {
  key: K;
  value: V;
  prev: CacheNode<K, V> | null;
  next: CacheNode<K, V> | null;
  lastAccessed: number;
  accessCount: number;
  sizeBytes: number;
}

/**
 * LRU Cache implementation with automatic eviction
 * Implements true LRU using linked hash map pattern
 */
export class LRUCache<K, V> {
  private map = new Map<K, CacheNode<K, V>>();
  private head: CacheNode<K, V>;
  private tail: CacheNode<K, V>;
  private currentSize = 0;
  private currentMemoryBytes = 0;
  private readonly metrics: CacheMetrics;

  /**
   * Create a new LRU Cache
   * @param maxSize Maximum number of entries (default: 1000)
   * @param maxMemoryBytes Maximum memory usage in bytes (default: 100MB)
   */
  constructor(
    private readonly maxSize: number = 1000,
    private readonly maxMemoryBytes: number = 100 * 1024 * 1024, // 100MB
    metrics?: CacheMetrics
  ) {
    // Initialize doubly-linked list
    this.head = {
      key: null as any,
      value: null as any,
      prev: null,
      next: null,
      lastAccessed: 0,
      accessCount: 0,
      sizeBytes: 0
    };
    this.tail = {
      key: null as any,
      value: null as any,
      prev: this.head,
      next: null,
      lastAccessed: 0,
      accessCount: 0,
      sizeBytes: 0
    };
    this.head.next = this.tail;
    this.tail.prev = this.head;

    this.metrics = metrics || new CacheMetrics();
  }

  /**
   * Get value from cache
   * O(1) operation
   */
  get(key: K): V | undefined {
    const node = this.map.get(key);

    if (node === undefined) {
      this.metrics.recordMiss();
      return undefined;
    }

    // Update access tracking
    node.lastAccessed = Date.now();
    node.accessCount++;

    // Move to end (most recently used)
    this.moveToEnd(node);

    this.metrics.recordHit();
    return node.value;
  }

  /**
   * Set value in cache
   * O(1) operation
   */
  set(key: K, value: V, sizeBytes: number = 1024): void {
    const existing = this.map.get(key);

    if (existing) {
      // Update existing
      existing.value = value;
      existing.sizeBytes = sizeBytes;
      existing.lastAccessed = Date.now();
      existing.accessCount++;

      // Move to end
      this.moveToEnd(existing);

      // Update memory tracking
      const sizeDiff = sizeBytes - existing.sizeBytes;
      this.currentMemoryBytes += sizeDiff;

      return;
    }

    // Check if we need to evict
    while (this.currentSize >= this.maxSize || this.currentMemoryBytes + sizeBytes > this.maxMemoryBytes) {
      const evicted = this.evict();
      if (!evicted) {
        // Cannot evict more, stop adding
        this.metrics.recordEviction();
        return;
      }
    }

    // Create new node
    const newNode: CacheNode<K, V> = {
      key,
      value,
      prev: this.tail.prev,
      next: this.tail,
      lastAccessed: Date.now(),
      accessCount: 1,
      sizeBytes
    };

    // Add to linked list
    const prev = this.tail.prev!;
    prev.next = newNode;
    newNode.prev = prev;
    newNode.next = this.tail;
    this.tail.prev = newNode;

    // Add to map
    this.map.set(key, newNode);

    // Update tracking
    this.currentSize++;
    this.currentMemoryBytes += sizeBytes;

    this.metrics.recordHit(); // New entry is a "hit" for stats
  }

  /**
   * Check if key exists in cache
   */
  has(key: K): boolean {
    return this.map.has(key);
  }

  /**
   * Delete entry from cache
   */
  delete(key: K): boolean {
    const node = this.map.get(key);
    if (!node) return false;

    this.remove(node);
    this.map.delete(key);
    this.currentSize--;
    this.currentMemoryBytes -= node.sizeBytes;

    return true;
  }

  /**
   * Clear all entries
   */
  clear(): void {
    this.map.clear();
    this.head.next = this.tail;
    this.tail.prev = this.head;
    this.currentSize = 0;
    this.currentMemoryBytes = 0;
    this.metrics.reset();
  }

  /**
   * Get current size
   */
  get size(): number {
    return this.currentSize;
  }

  /**
   * Get current memory usage
   */
  get memoryBytes(): number {
    return this.currentMemoryBytes;
  }

  /**
   * Get cache metrics
   */
  getMetrics(): CacheMetrics {
    return this.metrics;
  }

  /**
   * Get least recently used key (for debugging)
   */
  getLRUKey(): K | undefined {
    const lru = this.head.next;
    if (lru === this.tail || lru === null) return undefined;
    return lru.key;
  }

  /**
   * Get most recently used key (for debugging)
   */
  getMRUKey(): K | undefined {
    const mru = this.tail.prev;
    if (mru === this.head || mru === null) return undefined;
    return mru.key;
  }

  /**
   * Get all cache keys (for debugging)
   */
  keys(): IterableIterator<K> {
    return this.map.keys();
  }

  /**
   * Move node to end (most recently used)
   */
  private moveToEnd(node: CacheNode<K, V>): void {
    this.remove(node);
    this.insert(node);
  }

  /**
   * Remove node from linked list
   */
  private remove(node: CacheNode<K, V>): void {
    const prev = node.prev!;
    const next = node.next!;
    prev.next = next;
    next.prev = prev;
  }

  /**
   * Insert node at end (before tail)
   */
  private insert(node: CacheNode<K, V>): void {
    const prev = this.tail.prev!;
    prev.next = node;
    node.prev = prev;
    node.next = this.tail;
    this.tail.prev = node;
  }

  /**
   * Evict least recently used entry
   * Returns the evicted node's key, or undefined if nothing evicted
   */
  private evict(): K | undefined {
    const lru = this.head.next;

    // Check if we have anything to evict
    if (lru === this.tail || lru === this.head || lru === null) {
      return undefined;
    }

    const key = lru.key;

    this.remove(lru);
    this.map.delete(key);
    this.currentSize--;
    this.currentMemoryBytes -= lru.sizeBytes;

    this.metrics.recordEviction();

    return key;
  }
}
