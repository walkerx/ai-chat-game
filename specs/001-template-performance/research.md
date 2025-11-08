# Research Report: Template Performance Optimization

**Date**: 2025-11-08
**Feature**: 001-template-performance
**Phase**: 0 - Research & Analysis

## Research Tasks Completed

### Task 1: Nunjucks Template Engine Pre-compilation Best Practices

**Decision**: Implement template fragment pre-compilation with separate cache layers

**Rationale**: 
- Nunjucks natively supports template compilation via `nunjucks.compile()`
- Compiled templates can be cached and reused across sessions
- Pre-compilation eliminates runtime parsing overhead
- Fragment-based approach allows mixing static and dynamic content

**Key Findings**:
- Nunjucks `compile()` method creates reusable template objects
- Compiled templates are thread-safe and can be shared
- Cache key should include template content hash and variable context
- Auto-escape and filters are preserved in compiled templates

**Implementation Pattern**:
```typescript
// Pre-compile and cache
const compiled = nunjucks.compile(templateString, env);
cache.set(templateKey, compiled);
// Reuse compiled template
const output = compiled.render(context);
```

**Reference**: Nunjucks documentation and source code analysis

---

### Task 2: LRU Cache Implementation for Template Storage

**Decision**: Implement true LRU cache using LinkedHashMap pattern with dual storage

**Rationale**:
- LRU eviction ensures most-used templates stay in cache
- O(1) access time for cache hits
- Automatic eviction prevents memory bloat
- Predictable memory usage with configurable max size

**Key Findings**:
- Use Map for O(1) access + LinkedList for order tracking
- Track access time in metadata for eviction decisions
- Consider memory weight in eviction algorithm
- Metrics: hit rate, miss rate, eviction count

**Implementation Pattern**:
```typescript
class LRUCache<K, V> {
  private map = new Map<K, Node<K, V>>();
  private maxSize: number;
  
  get(key: K): V | undefined {
    // Move to end (most recently used)
    const node = this.map.get(key);
    if (node) {
      this.moveToEnd(node);
      return node.value;
    }
    return undefined;
  }
}
```

**Alternatives Considered**:
- Simple Map with TTL: Simpler but no size limit
- Random eviction: Faster but less predictable
- Time-based expiry: Good for freshness but misses usage patterns

---

### Task 3: Asynchronous Schema Loading Patterns

**Decision**: Use async/await with Promise.all() for parallel loading and lazy initialization

**Rationale**:
- Non-blocking initialization improves startup time
- Parallel loading reduces total load time
- Graceful degradation if some schemas fail to load
- Better user experience with progressive enhancement

**Key Findings**:
- Use `fs.promises` for modern async file operations
- Load schemas in parallel with `Promise.all()`
- Cache loaded schemas to avoid re-loading
- Provide fallback for missing schemas

**Implementation Pattern**:
```typescript
async function loadSchemas(): Promise<Map<string, any>> {
  const files = await fs.promises.readdir(schemasDir);
  const loadPromises = files
    .filter(f => f.endsWith('.json'))
    .map(async file => {
      const content = await fs.promises.readFile(path.join(schemasDir, file), 'utf-8');
      return [file, JSON.parse(content)];
    });
  
  const entries = await Promise.all(loadPromises);
  return new Map(entries);
}
```

---

### Task 4: String Pooling and Memory Optimization

**Decision**: Implement string interning for common template fragments

**Rationale**:
- Reduces memory allocation overhead
- String interning allows reference equality checks
- Especially effective for repeated template markers and separators
- Low implementation complexity with high ROI

**Key Findings**:
- Use `Symbol` or string intern pool for repeated fragments
- Track pool size and hit rate
- Apply to: separators, template markers, common phrases
- Measure impact on GC pressure

**Implementation Pattern**:
```typescript
class StringPool {
  private pool = new Map<string, string>();
  
  intern(str: string): string {
    if (this.pool.has(str)) {
      return this.pool.get(str)!;
    }
    this.pool.set(str, str);
    return str;
  }
}
```

---

## Architecture Decisions

### Overall Optimization Strategy

**Three-Phase Approach** (Priority Order):

1. **Phase 1: Template Fragment Pre-compilation** (Highest Impact, Lowest Risk)
   - Pre-compile static template fragments
   - Cache compiled templates with content-based keys
   - Expected: 40-50% render time reduction

2. **Phase 2: LRU Cache Implementation** (Medium Impact, Medium Risk)
   - Replace simple Map with true LRU cache
   - Automatic eviction of old templates
   - Track cache metrics
   - Expected: 60-80% CPU reduction on compilation

3. **Phase 3: Async Schema Loading** (Lower Impact, Low Risk)
   - Load schemas in background
   - Progressive initialization
   - Expected: 50-70% startup time reduction

### Module Boundaries

**TemplateCache**:
- Responsibility: Pre-compilation and storage of template fragments
- Interface: `get(key, loader), set(key, value), clear()`
- Dependencies: Nunjucks engine

**LRUManager**:
- Responsibility: Eviction policy and cache size management
- Interface: `get(key), set(key, value), evict()`
- Dependencies: None (standalone)

**SchemaLoader**:
- Responsibility: Async schema loading and caching
- Interface: `load(), get(name), ready()`
- Dependencies: File system, fs.promises

**StringPool**:
- Responsibility: String interning for common fragments
- Interface: `intern(str), stats()`
- Dependencies: None (standalone)

---

## Performance Targets Validation

| Metric | Target | Achievable? | Notes |
|--------|--------|-------------|-------|
| Render Performance | 40-60% improvement | ✅ Yes | Pre-compilation eliminates parsing |
| CPU Usage | 60-80% reduction | ✅ Yes | LRU cache prevents re-compilation |
| Cache Hit Rate | 90%+ | ✅ Yes | LRU ensures hot templates stay cached |
| Concurrent Sessions | 2-3x increase | ✅ Yes | Lower per-session overhead |
| Memory Allocation | 50% reduction | ✅ Yes | String pooling + caching |
| Startup Time | 50-70% reduction | ✅ Yes | Async loading |
| Response Time | 99% < 2s | ✅ Yes | Combined optimizations |

---

## Testing Strategy

### Unit Tests
- TemplateCache: pre-compilation, caching, retrieval
- LRUManager: eviction logic, size limits, order tracking
- SchemaLoader: async loading, error handling, caching
- StringPool: interning, deduplication, metrics

### Integration Tests
- End-to-end render performance with 100 sessions
- Cache hit rate measurement over 1000 renders
- Memory profiling under load
- Startup time measurement

### Performance Benchmarks
- Baseline: current render time
- Phase 1: target 40-50% improvement
- Phase 2: target 60-80% CPU reduction
- Phase 3: target 50-70% startup improvement

---

## Risks and Mitigations

### Risk 1: Memory Bloat from Cache
- **Mitigation**: LRU eviction with configurable max size
- **Monitoring**: Track cache size and memory usage
- **Fallback**: Clear cache on memory pressure

### Risk 2: Cache Invalidation
- **Mitigation**: Content-based cache keys (hash + version)
- **Strategy**: Invalidate on template file changes
- **Fallback**: TTL-based expiration as backup

### Risk 3: Race Conditions in Async Loading
- **Mitigation**: Use async initialization guards
- **Pattern**: Double-checked locking for schema readiness
- **Fallback**: Return empty/default schemas if load fails

### Risk 4: Performance Degradation on Cold Start
- **Mitigation**: Pre-warm critical templates
- **Strategy**: Load most-used templates first
- **Fallback**: Synchronous loading for critical path

---

## Success Criteria Validation

✅ All research tasks completed with concrete implementation patterns
✅ Performance targets validated as achievable
✅ Architecture decisions documented with rationale
✅ Testing strategy defined with measurable outcomes
✅ Risk mitigation plans in place
✅ Module boundaries clearly defined
✅ No unresolved clarifications or blockers

**Research Phase**: ✅ COMPLETE
**Ready for Phase 1**: ✅ YES
