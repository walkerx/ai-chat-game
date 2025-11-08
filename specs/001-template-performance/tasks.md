---

description: "Task list for template performance optimization implementation"
---

# Tasks: Template Performance Optimization

**Input**: Design documents from `/specs/001-template-performance/`
**Prerequisites**: plan.md ✅, spec.md ✅, data-model.md ✅, contracts/ ✅, quickstart.md ✅

**Tests**: No tests explicitly requested in specification - skipping test generation to focus on implementation

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3, US4)
- Include exact file paths in descriptions

## Path Conventions

- **Single Next.js project**: `src/lib/` for core logic, `tests/` for test files
- Paths shown below follow the existing project structure in `/Users/walker/Develop/repo/agents_team/ai-chat-game/`

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization and basic structure

- [X] T001 Create cache directory structure in src/lib/cache/ for LRU management
- [X] T002 Create loaders directory structure in src/lib/loaders/ for async schema loading
- [X] T003 [P] Update TypeScript configuration if needed for new directories
- [X] T004 [P] Review and document current template rendering flow in nunjucks-engine.ts

**Checkpoint**: Directory structure ready for optimization components

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure that MUST be complete before ANY user story can be implemented

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T005 Implement LRUCache class in src/lib/cache/lru-manager.ts (FR-002, FR-008)
- [X] T006 [P] Create CacheMetrics tracking in src/lib/cache/cache-metrics.ts (FR-005)
- [X] T007 [P] Implement StringPool for memory optimization in src/lib/cache/string-pool.ts (FR-007)
- [X] T008 Create performance monitoring utilities in src/lib/cache/performance-profiler.ts (SC-001 to SC-007)

**Checkpoint**: Core optimization infrastructure ready - user story implementation can now begin in parallel

---

## Phase 3: User Story 1 - Faster Game Response Time (Priority: P1) 🎯 MVP

**Goal**: Implement template fragment pre-compilation to reduce template rendering time by 40-60%

**Independent Test**: Measure time from player input to AI response display. Can be tested with automated game turns and timing measurements.

### Implementation for User Story 1

- [X] T009 [US1] Implement template fragment pre-compilation in src/lib/nunjucks-engine.ts (FR-001, FR-003)
- [X] T010 [US1] Update compileTemplate method to use TemplateCache with pre-compiled fragments (FR-001, SC-001)
- [X] T011 [US1] Integrate LRUCache with nunjucks-engine for automatic template caching (FR-002, SC-004)
- [X] T012 [US1] Add template content hash generation for cache key (FR-002)
- [X] T013 [US1] Update constants.ts to include new cache size limits and thresholds (SC-002, SC-003)

**Checkpoint**: Template rendering performance improved by 40-60%, cache hit rate tracking active

---

## Phase 4: User Story 2 - Efficient System Resource Usage (Priority: P1)

**Goal**: Implement memory optimization and resource management to support 2-3x more concurrent sessions

**Independent Test**: Monitor CPU and memory usage while simulating 100 concurrent game sessions.

### Implementation for User Story 2

- [ ] T014 [US2] Integrate StringPool with template composition in src/lib/template-engine.ts (FR-007, SC-005)
- [ ] T015 [US2] Implement automatic memory tracking and eviction in LRUCache (FR-002, SC-002, SC-003)
- [ ] T016 [US2] Add heap allocation monitoring in PerformanceProfiler (SC-005)
- [ ] T017 [US2] Update game-engine.ts to leverage optimized template rendering (SC-003)
- [ ] T018 [US2] Add memory pressure listeners and automatic cache cleanup (SC-002, SC-003)

**Checkpoint**: System supports 100+ concurrent sessions, memory usage below 4GB, CPU usage below 70%

---

## Phase 5: User Story 3 - Template Compilation Optimization (Priority: P2)

**Goal**: Implement true LRU cache with 5x faster repeated template renders and automatic eviction

**Independent Test**: Measure template compilation time across multiple renders with and without caching.

### Implementation for User Story 3

- [ ] T019 [US3] Implement LRU eviction algorithm in LRUCache (FR-002, SC-004)
- [ ] T020 [US3] Add access order tracking and least recently used detection (FR-002)
- [ ] T021 [US3] Create cache statistics API endpoint in src/app/api/cache/stats/route.ts (FR-005)
- [ ] T022 [US3] Implement cache performance dashboard metrics (SC-001 to SC-007)
- [ ] T023 [US3] Add cache invalidation for modified templates (FR-008)
- [ ] T024 [US3] Test cache hit rate achieves 90%+ over 1000 template renders (SC-004)

**Checkpoint**: 5x faster template re-renders, automatic LRU eviction working, 90%+ cache hit rate achieved

---

## Phase 6: User Story 4 - Background Loading for Better Startup (Priority: P3)

**Goal**: Implement asynchronous schema loading to reduce cold start time by 50-70%

**Independent Test**: Measure time to first meaningful response during game startup.

### Implementation for User Story 4

- [ ] T025 [US4] Create SchemaLoader in src/lib/loaders/schema-loader.ts (FR-004, SC-006)
- [ ] T026 [US4] Implement async/await schema file loading with Promise.all (FR-004, SC-006)
- [ ] T027 [US4] Add background loading initialization to nunjucks-engine.ts constructor (FR-004)
- [ ] T028 [US4] Update template validation to use loaded schemas (FR-004, FR-006)
- [ ] T029 [US4] Add fallback handling for missing or failed schema loads (FR-004, FR-006)
- [ ] T030 [US4] Test cold start time reduced by 50-70% (SC-006, SC-007)

**Checkpoint**: Cold start time improved by 50-70%, no blocking during initialization, graceful schema load failures

---

## Phase N: Polish & Cross-Cutting Concerns

**Purpose**: Improvements that affect multiple user stories

- [ ] T031 [P] Run ESLint and TypeScript compiler across all modified files
- [ ] T032 Create performance benchmark script to validate SC-001 to SC-007 (SC-001 to SC-007)
- [ ] T033 Update quickstart.md with new performance metrics and cache statistics (FR-005)
- [ ] T034 [P] Add inline code documentation for new optimization components
- [ ] T035 Review and verify backward compatibility with existing template files (FR-008)
- [ ] T036 Test end-to-end with 100 concurrent sessions to validate all success criteria (SC-003, SC-007)

**Checkpoint**: All success criteria validated, code quality verified, backward compatibility confirmed

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies - can start immediately
- **Foundational (Phase 2)**: Depends on Setup completion - BLOCKS all user stories
- **User Stories (Phase 3+)**: All depend on Foundational phase completion
  - US1 and US2 can run in parallel (both P1 priority, independent components)
  - US3 can start after US1 completes (depends on template cache infrastructure)
  - US4 can start after Foundational (independent async loading)
  - Or sequentially in priority order (US1 → US2 → US3 → US4)
- **Polish (Final Phase)**: Depends on all desired user stories being complete

### User Story Dependencies

- **User Story 1 (P1)**: Can start after Foundational - No dependencies on other stories (Template pre-compilation foundation)
- **User Story 2 (P1)**: Can start after Foundational - May integrate with US1 but independently testable (Memory optimization independent)
- **User Story 3 (P2)**: Can start after Foundational and preferably after US1 - Depends on LRU cache infrastructure from US1
- **User Story 4 (P3)**: Can start after Foundational - Independent async loading system (Can run in parallel with US1/US2)

### Within Each User Story

- Foundational: Cache components before integration
- User Story 1: Pre-compilation before LRU integration
- User Story 2: StringPool before memory tracking
- User Story 3: LRU algorithm before statistics
- User Story 4: SchemaLoader before integration
- All stories: Core implementation before monitoring/metrics

### Parallel Opportunities

- All Setup tasks marked [P] can run in parallel (T003, T004)
- All Foundational tasks marked [P] can run in parallel (T006, T007)
- US1 and US2 can run in parallel after Foundational (independent P1 stories)
- US4 can run in parallel with US1/US2 (independent P3 story)
- All models/components within a story marked [P] can run in parallel

---

## Parallel Example: User Story 1

```bash
# US1 tasks can run in sequence (depends on Foundational):
Task: "Implement template fragment pre-compilation in src/lib/nunjucks-engine.ts"
Task: "Update compileTemplate method to use TemplateCache with pre-compiled fragments"
Task: "Integrate LRUCache with nunjucks-engine for automatic template caching"
Task: "Add template content hash generation for cache key"
Task: "Update constants.ts to include new cache size limits"

# Can run in parallel with US1:
# US2: "Integrate StringPool with template composition"
# US4: "Create SchemaLoader in src/lib/loaders/schema-loader.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (CRITICAL - blocks all stories)
3. Complete Phase 3: User Story 1 (Template pre-compilation - highest impact)
4. **STOP and VALIDATE**: Test User Story 1 independently (SC-001, SC-004)
5. Deploy/demo if ready with 40-60% performance improvement

### Incremental Delivery

1. Complete Setup + Foundational → Foundation ready
2. Add User Story 1 → Test independently → Deploy/Demo (MVP!)
3. Add User Story 2 → Test independently → Deploy/Demo (Memory optimization)
4. Add User Story 3 → Test independently → Deploy/Demo (LRU cache complete)
5. Add User Story 4 → Test independently → Deploy/Demo (Async loading)
6. Each story adds value without breaking previous stories

### Parallel Team Strategy

With multiple developers:

1. Team completes Setup + Foundational together (T001-T008)
2. Once Foundational is done:
   - Developer A: User Story 1 (T009-T013) - Template pre-compilation
   - Developer B: User Story 2 (T014-T018) - Memory optimization
   - Developer C: User Story 4 (T025-T030) - Async schema loading (independent)
3. After US1 complete: Developer A/D: User Story 3 (T019-T024) - LRU cache optimization
4. Stories complete and integrate independently

---

## Success Criteria Validation

**Performance Targets (SC-001 to SC-007)**:
- SC-001: Measure template render time improvement (40-60% target)
- SC-002: Monitor CPU utilization during template processing (60-80% reduction target)
- SC-003: Test concurrent session capacity (2-3x increase target)
- SC-004: Track cache hit rate over 1000 renders (90%+ target)
- SC-005: Measure heap allocations during composition (50% reduction target)
- SC-006: Measure cold start time (50-70% reduction target)
- SC-007: Track response time distribution (99% < 2s target)

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps task to specific user story for traceability
- Each user story should be independently completable and testable
- Tests not explicitly requested in spec - focusing on implementation
- Commit after each task or logical group
- Stop at any checkpoint to validate story independently
- Avoid: vague tasks, same file conflicts, cross-story dependencies that break independence
- All optimizations maintain backward compatibility (FR-008)
- TypeScript strict mode maintained throughout (Constitution II)
- 4-layer template architecture preserved (Constitution I)
