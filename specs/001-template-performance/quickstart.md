# Quick Start Guide: Template Performance Optimization

**Version**: 1.0.0
**Feature**: 001-template-performance
**Phase**: 1 - Design & Contracts

## Overview

This guide will help you understand and implement the template performance optimization feature. The implementation follows a three-phase approach: pre-compilation, LRU caching, and async schema loading.

## Architecture at a Glance

```mermaid
graph LR
    A[GameEngine] --> B[NunjucksTemplateEngine]
    B --> C[TemplateCache]
    B --> D[LRUManager]
    B --> E[StringPool]
    B --> F[SchemaLoader]
    B --> G[PerformanceProfiler]
```

## Quick Setup

### Prerequisites

- Node.js 18+
- TypeScript 5.0+
- Existing Nunjucks template engine setup
- Next.js 14 project

### Installation Steps

1. **Verify Current Structure**
   ```bash
   ls src/lib/
   # Should see: template-engine.ts, nunjucks-engine.ts, templates/
   ```

2. **Review Existing Code**
   - `src/lib/nunjucks-engine.ts` - Current Nunjucks wrapper
   - `src/lib/template-engine.ts` - Template composition engine
   - `src/lib/game-engine.ts` - Game session management

3. **Check Dependencies**
   ```bash
   npm list nunjucks zod
   # Verify nunjucks and zod are installed
   ```

## Implementation Guide

### Phase 1: Template Fragment Pre-compilation (Start Here)

**Goal**: Eliminate repeated template compilation overhead

**Files Modified**:
- `src/lib/nunjucks-engine.ts`

**Key Changes**:

1. **Add Pre-compilation Cache**
   ```typescript
   export class NunjucksTemplateEngine {
     private compiledTemplates = new Map<string, nunjucks.Template>();
     private templateAccessOrder: string[] = [];
     
     private compileTemplate(templateKey: string, templateContent: string): nunjucks.Template {
       // Check cache
       if (this.compiledTemplates.has(templateKey)) {
         this.updateAccessOrder(templateKey);
         return this.compiledTemplates.get(templateKey)!;
       }
       
       // LRU eviction
       if (this.compiledTemplates.size >= this.MAX_CACHE_SIZE) {
         const lruKey = this.templateAccessOrder.shift()!;
         this.compiledTemplates.delete(lruKey);
       }
       
       // Compile and cache
       const compiled = nunjucks.compile(templateContent, this.nunjucksEngine);
       this.compiledTemplates.set(templateKey, compiled);
       this.templateAccessOrder.push(templateKey);
       
       return compiled;
     }
   }
   ```

2. **Test Pre-compilation**
   ```typescript
   // In test file: tests/unit/nunjucks-engine.test.ts
   describe('Template Pre-compilation', () => {
     it('should cache compiled templates', async () => {
       const engine = new NunjucksTemplateEngine();
       const template1 = 'Hello {{ name }}';
       const template2 = 'Hello {{ name }}';
       
       // First render - should compile
       const result1 = engine.render(template1, { name: 'World' });
       
       // Second render - should use cache
       const result2 = engine.render(template2, { name: 'World' });
       
       expect(engine.getCacheStats().size).toBe(1);
       expect(result1).toBe(result2);
     });
   });
   ```

**Expected Performance Gain**: 40-50% render time reduction

---

### Phase 2: LRU Cache Implementation

**Goal**: Intelligent cache eviction and memory management

**Files Modified**:
- `src/lib/cache/lru-manager.ts` (new)
- `src/lib/nunjucks-engine.ts`

**Key Changes**:

1. **Create LRU Manager**
   ```typescript
   // src/lib/cache/lru-manager.ts
   export class LRUCache<K, V> {
     private map = new Map<K, Node<K, V>>();
     private head: Node<K, V>;
     private tail: Node<K, V>;
     
     constructor(private maxSize: number) {
       this.head = { key: null!, value: null!, prev: null!, next: null! };
       this.tail = { key: null!, value: null!, prev: this.head, next: null! };
       this.head.next = this.tail;
     }
     
     get(key: K): V | undefined {
       const node = this.map.get(key);
       if (!node) return undefined;
       
       // Move to end (most recently used)
       this.moveToEnd(node);
       return node.value;
     }
     
     set(key: K, value: V): void {
       const existing = this.map.get(key);
       if (existing) {
         existing.value = value;
         this.moveToEnd(existing);
         return;
       }
       
       // Add new node
       if (this.map.size >= this.maxSize) {
         const lru = this.head.next!;
         this.remove(lru);
         this.map.delete(lru.key);
       }
       
       const newNode: Node<K, V> = {
         key, value, prev: this.tail.prev!, next: this.tail
       };
       
       this.map.set(key, newNode);
       this.insert(newNode);
     }
     
     private moveToEnd(node: Node<K, V>): void {
       this.remove(node);
       this.insert(node);
     }
     
     // ... helper methods
   }
   ```

2. **Integrate with Template Cache**
   ```typescript
   // In nunjucks-engine.ts
   export class NunjucksTemplateEngine {
     private cache: LRUCache<string, nunjucks.Template>;
     
     constructor() {
       this.cache = new LRUCache<string, nunjucks.Template>(1000);
       // ... rest of initialization
     }
     
     private compileTemplate(templateKey: string, templateContent: string): nunjucks.Template {
       const cached = this.cache.get(templateKey);
       if (cached) {
         return cached;
       }
       
       const compiled = nunjucks.compile(templateContent, this.nunjucksEngine);
       this.cache.set(templateKey, compiled);
       return compiled;
     }
   }
   ```

**Expected Performance Gain**: 60-80% CPU reduction during compilation

---

### Phase 3: Async Schema Loading

**Goal**: Non-blocking initialization and faster startup

**Files Modified**:
- `src/lib/loaders/schema-loader.ts` (new)
- `src/lib/nunjucks-engine.ts`

**Key Changes**:

1. **Create Async Schema Loader**
   ```typescript
   // src/lib/loaders/schema-loader.ts
   export class SchemaLoader {
     private schemas = new Map<string, any>();
     private loadingPromises = new Map<string, Promise<any>>();
     private isInitialized = false;
     
     async load(): Promise<void> {
       if (this.isInitialized) return;
       
       try {
         const files = await fs.promises.readdir(this.schemasDir);
         const loadPromises = files
           .filter(f => f.endsWith('.json'))
           .map(async file => {
             const filePath = path.join(this.schemasDir, file);
             const content = await fs.promises.readFile(filePath, 'utf-8');
             const schema = JSON.parse(content);
             const name = file.replace('.json', '');
             return [name, schema] as const;
           });
         
         const entries = await Promise.all(loadPromises);
         for (const [name, schema] of entries) {
           this.schemas.set(name, schema);
         }
         
         this.isInitialized = true;
       } catch (error) {
         console.error('Schema loading failed:', error);
         throw error;
       }
     }
     
     async getSchema(name: string): Promise<any> {
       // If loading, wait for it
       const loadingPromise = this.loadingPromises.get(name);
       if (loadingPromise) {
         return loadingPromise;
       }
       
       // If not loading and schema exists, return it
       if (this.schemas.has(name)) {
         return this.schemas.get(name);
       }
       
       // Start loading if initialized
       if (this.isInitialized) {
         throw new Error(`Schema ${name} not found`);
       }
       
       // Wait for full initialization
       await this.load();
       return this.schemas.get(name);
     }
   }
   ```

2. **Integrate with Engine**
   ```typescript
   // In nunjucks-engine.ts
   export class NunjucksTemplateEngine {
     private schemaLoader: SchemaLoader;
     
     constructor() {
       this.schemaLoader = new SchemaLoader();
       // Start async loading in background
       this.schemaLoader.load().catch(err => {
         console.error('Background schema loading failed:', err);
       });
     }
     
     async validateResponse(response: string, schema: z.ZodType<GameResponse>): Promise<GameResponse> {
       // Ensure schemas are loaded
       if (!this.schemaLoader.isInitialized) {
         await this.schemaLoader.load();
       }
       
       // ... validation logic
     }
   }
   ```

**Expected Performance Gain**: 50-70% startup time reduction

---

## Testing Guide

### Unit Tests

**Template Cache Tests**
```typescript
// tests/unit/template-cache.test.ts
describe('TemplateCache', () => {
  it('should pre-compile templates', () => { /* ... */ });
  it('should cache compiled templates', () => { /* ... */ });
  it('should evict LRU on overflow', () => { /* ... */ });
  it('should track access order', () => { /* ... */ });
});
```

**LRU Manager Tests**
```typescript
// tests/unit/lru-manager.test.ts
describe('LRUCache', () => {
  it('should evict least recently used', () => { /* ... */ });
  it('should maintain O(1) access time', () => { /* ... */ });
  it('should handle size limits', () => { /* ... */ });
});
```

**Schema Loader Tests**
```typescript
// tests/unit/schema-loader.test.ts
describe('SchemaLoader', () => {
  it('should load schemas asynchronously', async () => { /* ... */ });
  it('should cache loaded schemas', async () => { /* ... */ });
  it('should handle missing files gracefully', async () => { /* ... */ });
});
```

### Integration Tests

```typescript
// tests/integration/template-performance.test.ts
describe('Template Performance', () => {
  it('should achieve 40% render time improvement', async () => {
    const engine = new NunjucksTemplateEngine();
    
    // Measure baseline
    const start = performance.now();
    for (let i = 0; i < 1000; i++) {
      await engine.render('{{ text }}', { text: 'test' });
    }
    const baseline = performance.now() - start;
    
    // Expected: baseline * 0.6 (40% improvement)
    expect(baseline).toBeLessThan(baseline * 0.6);
  });
});
```

### Load Tests

```typescript
// tests/load/concurrent-sessions.test.ts
describe('Concurrent Sessions Load Test', () => {
  it('should handle 100 concurrent sessions', async () => {
    const sessions = Array.from({ length: 100 }, (_, i) => 
      createGameSession(`session-${i}`)
    );
    
    const promises = sessions.map(session => 
      processTurn(session.id, 'test action')
    );
    
    const results = await Promise.all(promises);
    expect(results).toHaveLength(100);
    expect(results.every(r => r.status === 'success')).toBe(true);
  });
});
```

## Performance Monitoring

### Enable Performance Tracking

```typescript
// In nunjucks-engine.ts
const profiler = new PerformanceProfiler({
  enabled: process.env.NODE_ENV === 'development',
  maxMeasurements: 10000
});

const renderStart = profiler.startTimer('render');
try {
  const result = compiled.render(context);
  profiler.record(renderStart, 'render', { templateKey });
  return result;
} catch (error) {
  profiler.record(renderStart, 'render', { error: true });
  throw error;
}
```

### View Metrics

```bash
# Get cache statistics
curl http://localhost:3000/api/cache/stats

# Get performance metrics
curl http://localhost:3000/api/performance/metrics

# Get performance summary
curl http://localhost:3000/api/performance/summary
```

## Monitoring Dashboard

**Key Metrics to Watch**:
- Cache hit rate (target: 90%+)
- Average render time (target: < 50ms)
- Memory usage (monitor for growth)
- CPU utilization (target: 60-80% reduction)
- Concurrent session capacity (target: 2-3x increase)

## Troubleshooting

### Issue: Cache Hit Rate Low

**Symptoms**: Cache hit rate < 70%

**Diagnosis**:
```typescript
const stats = engine.getCacheStats();
console.log('Cache stats:', stats);
// Check: frequent evictions, small cache size
```

**Solution**:
- Increase `MAX_CACHE_SIZE`
- Check for cache key collisions
- Verify LRU eviction is working

### Issue: High Memory Usage

**Symptoms**: Memory > 100MB for 100 sessions

**Diagnosis**:
```typescript
const memoryStats = engine.getMemoryStats();
console.log('Memory usage:', memoryStats);
// Check: cache size, string pool size
```

**Solution**:
- Reduce `MAX_CACHE_SIZE`
- Implement memory-based eviction
- Add memory pressure listeners

### Issue: Slow Startup

**Symptoms**: Initial load > 3 seconds

**Diagnosis**:
```typescript
const profiler = engine.getProfiler();
const startupTime = profiler.getStartupTime();
console.log('Startup time:', startupTime);
```

**Solution**:
- Enable async schema loading
- Pre-warm critical templates
- Defer non-critical initialization

## Common Pitfalls

### ❌ Don't: Use Content Hash as Cache Key
```typescript
// BAD
const key = contentHash; // Collision if same content, different usage
```

### ✅ Do: Use Context-Aware Cache Keys
```typescript
// GOOD
const key = `${contentHash}:${contextHash}`;
```

### ❌ Don't: Clear Cache on Every Request
```typescript
// BAD
engine.clearCache(); // Defeats purpose of caching
```

### ✅ Do: Use LRU Eviction
```typescript
// GOOD
const lru = new LRUCache<string, Template>(1000);
```

### ❌ Don't: Load All Schemas Synchronously
```typescript
// BAD
const schemas = fs.readdirSync(dir).map(f => JSON.parse(fs.readFileSync(f)));
// Blocks startup
```

### ✅ Do: Load Schemas Asynchronously
```typescript
// GOOD
await schemaLoader.load();
// Non-blocking, background loading
```

## Success Validation

### Checklist

- [ ] Pre-compilation implemented and tested
- [ ] LRU cache working with 90%+ hit rate
- [ ] Async schema loading non-blocking
- [ ] Performance metrics show 40-60% improvement
- [ ] CPU usage reduced by 60-80%
- [ ] Memory usage stable (no leaks)
- [ ] 100 concurrent sessions supported
- [ ] All tests passing
- [ ] No breaking changes to existing code

### Performance Benchmarks

Run these commands to validate performance:

```bash
# 1. Run unit tests
npm test -- --testPathPattern=unit

# 2. Run integration tests
npm test -- --testPathPattern=integration

# 3. Run load tests
npm test -- --testPathPattern=load

# 4. Check cache stats
curl http://localhost:3000/api/cache/stats | jq

# 5. Check performance summary
curl http://localhost:3000/api/performance/summary | jq
```

### Expected Results

| Metric | Baseline | Optimized | Improvement |
|--------|----------|-----------|-------------|
| Render Time | 100ms | 40-60ms | 40-60% faster |
| Cache Hit Rate | 0% | 90%+ | New metric |
| CPU Usage | 100% | 20-40% | 60-80% reduction |
| Memory/Request | 10MB | 5MB | 50% reduction |
| Concurrent Capacity | 30 | 60-90 | 2-3x increase |

## Next Steps

After implementing and validating:

1. **Deploy to Staging** - Test with realistic load
2. **Monitor Production** - Track metrics and performance
3. **Tune Parameters** - Adjust cache size, memory limits
4. **Scale Testing** - Test with higher concurrency
5. **Document Lessons** - Update this guide with findings

## Support

**Resources**:
- Specification: `/specs/001-template-performance/spec.md`
- Research: `/specs/001-template-performance/research.md`
- Data Model: `/specs/001-template-performance/data-model.md`
- API Contracts: `/specs/001-template-performance/contracts/`

**Questions?**
- Review the research findings in `research.md`
- Check data model for entity definitions
- Consult API contracts for integration details

---

**Ready to start?** Begin with Phase 1: Template Fragment Pre-compilation.
