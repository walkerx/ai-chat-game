# Data Model: Template Performance Optimization

**Date**: 2025-11-08
**Feature**: 001-template-performance
**Phase**: 1 - Design & Contracts

## Entity Overview

### 1. TemplateCache

**Purpose**: Stores pre-compiled template fragments with LRU eviction

**Fields**:
- `id`: string (unique cache entry identifier)
- `templateKey`: string (content-based hash + version)
- `compiledTemplate`: nunjucks.Template (Nunjucks compiled template object)
- `contentHash`: string (SHA-256 of template content)
- `lastAccessed`: Date (timestamp for LRU ordering)
- `accessCount`: number (number of times accessed)
- `sizeBytes`: number (memory footprint)
- `createdAt`: Date (cache entry creation time)

**Relationships**: 
- Many TemplateCache entries → 1 NunjucksEngine instance

**State Transitions**:
- New → Active (first compilation)
- Active → Active (access updates lastAccessed)
- Active → Evicted (LRU eviction policy)

**Validation Rules**:
- templateKey must be unique
- contentHash must be 64-character hex string
- sizeBytes must be > 0
- lastAccessed must be <= current time

---

### 2. LRUManager

**Purpose**: Manages cache eviction policy and size limits

**Fields**:
- `id`: string (manager instance identifier)
- `maxSize`: number (maximum cache entries)
- `maxMemoryBytes`: number (memory limit in bytes)
- `currentSize`: number (current cache entry count)
- `currentMemoryBytes`: number (current memory usage)
- `evictionPolicy`: 'lru' | 'lfu' | 'size' (eviction algorithm)
- `metrics`: CacheMetrics (performance statistics)

**Relationships**:
- 1 LRUManager → Many TemplateCache entries

**State Transitions**:
- Initialized → Active (cache creation)
- Active → Active (evictions occur)
- Active → Resizing (max size changed)

**Validation Rules**:
- maxSize must be > 0
- maxMemoryBytes must be > 0
- currentSize <= maxSize
- currentMemoryBytes <= maxMemoryBytes

---

### 3. CacheMetrics

**Purpose**: Tracks cache performance and usage statistics

**Fields**:
- `cacheId`: string (associated cache identifier)
- `hits`: number (successful cache lookups)
- `misses`: number (failed cache lookups)
- `evictions`: number (entries evicted)
- `hitRate`: number (hits / (hits + misses))
- `averageAccessTimeMs`: number (average lookup time)
- `totalRequests`: number (total cache requests)
- `resetAt`: Date (metrics reset timestamp)

**Relationships**:
- 1 CacheMetrics → 1 LRUManager

**Derived Fields**:
- hitRate = hits / (hits + misses) * 100
- missRate = 100 - hitRate

**Validation Rules**:
- hits >= 0
- misses >= 0
- evictions >= 0
- 0 <= hitRate <= 100
- averageAccessTimeMs >= 0

---

### 4. StringPool

**Purpose**: String interning for common template fragments

**Fields**:
- `id`: string (pool instance identifier)
- `pool`: Map<string, string> (interned strings)
- `maxPoolSize`: number (maximum interned strings)
- `currentPoolSize`: number (current interned count)
- `hitCount`: number (successful intern lookups)
- `missCount`: number (new internations)
- `poolHitRate`: number (hit / (hit + miss))

**Relationships**:
- None (standalone utility)

**State Transitions**:
- Initialized → Active (first intern call)
- Active → Active (new strings added)
- Active → Eviction (pool size exceeded)

**Validation Rules**:
- maxPoolSize > 0
- currentPoolSize <= maxPoolSize
- hitCount >= 0
- missCount >= 0
- 0 <= poolHitRate <= 100

---

### 5. SchemaLoader

**Purpose**: Async loading and caching of validation schemas

**Fields**:
- `id`: string (loader instance identifier)
- `schemasDir`: string (directory path for schema files)
- `loadedSchemas`: Map<string, SchemaEntry> (cached schemas)
- `loadingPromises`: Map<string, Promise<SchemaEntry>> (in-flight loads)
- `isInitialized`: boolean (loader ready state)
- `initError`: Error | null (initialization error if any)
- `lastLoadedAt`: Date (last successful load)

**Relationships**:
- 1 SchemaLoader → Many SchemaEntry

**State Transitions**:
- Uninitialized → Loading (load() called)
- Loading → Ready (all schemas loaded)
- Loading → Error (load failed)
- Ready → Loading (reload triggered)

**Validation Rules**:
- schemasDir must be valid directory path
- loadedSchemas keys must be valid schema names
- isInitialized must be boolean

---

### 6. SchemaEntry

**Purpose**: Individual validation schema entry

**Fields**:
- `id`: string (schema identifier)
- `name`: string (schema name without extension)
- `content`: any (parsed JSON schema)
- `filePath`: string (source file path)
- `loadedAt`: Date (load timestamp)
- `fileSizeBytes`: number (file size)
- `hash`: string (content hash for cache validation)

**Relationships**:
- Many SchemaEntry → 1 SchemaLoader

**State Transitions**:
- Loading → Loaded (file read successfully)
- Loading → Error (file read failed)
- Loaded → Cached (added to loader cache)

**Validation Rules**:
- name must be non-empty string
- filePath must exist and be readable
- content must be valid JSON
- hash must be 64-character hex string

---

### 7. PerformanceProfiler

**Purpose**: Tracks rendering and compilation performance

**Fields**:
- `id`: string (profiler instance identifier)
- `measurements`: PerformanceMeasurement[] (performance records)
- `maxMeasurements`: number (retention limit)
- `enabled`: boolean (profiling active)
- `startTime`: Date (profiling start)

**Relationships**:
- None (standalone utility)

**State Transitions**:
- Disabled → Enabled (profiling activated)
- Enabled → Enabled (measurements added)
- Enabled → Disabled (profiling stopped)

**Validation Rules**:
- maxMeasurements > 0
- enabled must be boolean

---

### 8. PerformanceMeasurement

**Purpose**: Individual performance measurement record

**Fields**:
- `id`: string (measurement identifier)
- `operation`: 'compile' | 'render' | 'cache_lookup' | 'load_schema' (operation type)
- `durationMs`: number (operation duration in milliseconds)
- `templateKey`: string | null (associated template if applicable)
- `timestamp`: Date (measurement time)
- `metadata`: Record<string, any> (additional context)

**Relationships**:
- Many PerformanceMeasurement → 1 PerformanceProfiler

**State Transitions**:
- Created → Recorded (added to profiler)
- Recorded → Archived (retention expired)

**Validation Rules**:
- operation must be valid enum value
- durationMs >= 0
- timestamp must be <= current time
- templateKey is optional (null for non-template ops)

---

## Entity Relationships

```
NunjucksEngine
    │
    ├─── has 1 ──────────────► TemplateCache
    │                           │
    │                           ├─── managed by ──────────► LRUManager
    │                           │                           │
    │                           │                           └─── tracks ──► CacheMetrics
    │                           │
    │                           └─── uses ────────────────► StringPool
    │
    ├─── has 1 ──────────────► SchemaLoader
    │                           │
    │                           └─── contains ──────────► SchemaEntry (1..*)
    │
    └─── has 1 ──────────────► PerformanceProfiler
                                │
                                └─── records ──────────► PerformanceMeasurement (0..*)
```

## Data Flow

### 1. Template Compilation Flow
```
Request → TemplateCache.get(key) 
    ├─> Hit → Return cached template
    └─> Miss → Compile → LRUManager.checkSpace() 
                ├─> Need eviction → LRUManager.evict() 
                └─> Space available
    → Store in cache → LRUManager.updateStats() → Return template
```

### 2. Schema Loading Flow
```
Request → SchemaLoader.get(name)
    ├─> Hit → Return cached schema
    └─> Miss → Check loadingPromises
                ├─> In-flight → Wait for promise
                └─> Not loading → fs.promises.readFile()
                    → Parse JSON → Cache → Return schema
```

### 3. Performance Tracking Flow
```
Operation start → PerformanceProfiler.startTimer()
    ...
Operation end → PerformanceProfiler.record(duration, metadata)
    → Append to measurements
    → Check retention limit
    → Archive old measurements if needed
```

## Storage Requirements

### In-Memory (V1)
- **TemplateCache**: Map<string, nunjucks.Template> (max 1000 entries)
- **LRUManager**: Map<string, Node> + metadata
- **StringPool**: Map<string, string> (max 5000 strings)
- **SchemaLoader**: Map<string, SchemaEntry> (lazy loaded)
- **PerformanceProfiler**: Array<PerformanceMeasurement> (max 10000 records)

### Estimated Memory Usage
- **Cache overhead**: ~10-50KB per template
- **String pool**: ~50-100 bytes per string
- **Schema storage**: ~1-10KB per schema
- **Metrics**: ~100 bytes per measurement
- **Total for 100 sessions**: ~50-100MB

### Future (V2+)
- Redis for distributed cache
- Persistent storage for metrics
- Database for schema registry
- Time-series database for performance data

## Validation Rules Summary

### All Entities
- All ID fields must be unique
- All timestamp fields must be ISO 8601 format
- All numeric fields must be >= 0 (where specified)
- All required fields must be present

### Cross-Entity Rules
- LRUManager.currentSize <= LRUManager.maxSize
- LRUManager.currentMemoryBytes <= LRUManager.maxMemoryBytes
- StringPool.currentPoolSize <= StringPool.maxPoolSize
- PerformanceMeasurement.timestamp <= current time
- SchemaLoader.isInitialized == (loadedSchemas.size > 0)

## Error States

### TemplateCache Errors
- `CACHE_OVERFLOW`: maxSize exceeded even after eviction
- `COMPILATION_FAILED`: nunjucks.compile() threw error
- `INVALID_TEMPLATE`: template content is invalid
- `CACHE_CORRUPTED`: cache state is inconsistent

### LRUManager Errors
- `MEMORY_LIMIT_EXCEEDED`: maxMemoryBytes exceeded
- `EVICTION_FAILED`: unable to evict entries
- `INVALID_POLICY`: eviction policy not supported

### SchemaLoader Errors
- `FILE_NOT_FOUND`: schema file missing
- `INVALID_JSON`: schema file contains invalid JSON
- `INITIALIZATION_FAILED`: async loading failed
- `PERMISSION_DENIED`: cannot read schema directory

### PerformanceProfiler Errors
- `MEASUREMENT_BUFFER_FULL`: max measurements exceeded
- `INVALID_DURATION`: negative duration recorded
- `PROFILER_DISABLED`: profiling not active

## Summary

**Total Entities**: 8 core entities
**Relationships**: 12 documented relationships
**Validation Rules**: 35+ explicit rules
**Error States**: 15+ error conditions
**Memory Footprint**: 50-100MB for 100 concurrent sessions
**Scalability**: In-memory V1, Redis/DB V2+
