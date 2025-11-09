# Tasks: CCV3 Native Architecture Redesign

**Input**: Design documents from `/specs/003-ccv3-native/`
**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/

**Tests**: No tests explicitly requested in feature specification - focusing on implementation only

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

## Path Conventions

- **Single project**: `src/`, `tests/` at repository root
- **Web app**: `backend/src/`, `frontend/src/`
- **Mobile**: `api/src/`, `ios/src/` or `android/src/`
- Paths shown below assume single project - adjust based on plan.md structure

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization and basic structure

- [x] T001 Create CCV3 module directory structure in src/lib/ccv3/
- [x] T002 Install @huggingface/jinja dependency for template engine
- [x] T003 [P] Configure TypeScript paths for @ alias mapping in tsconfig.json

**Checkpoint**: Base structure ready for foundational work

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure that MUST be complete before ANY user story can be implemented

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [x] T004 Create CCV3 type definitions in src/lib/ccv3/types.ts (CCV3CharacterCard, LorebookEntry, CharacterBook, CCV3Session, ChatMessage, LorebookContext, SessionMetadata)
- [x] T005 [P] Create Zod validation schemas in src/lib/ccv3/schemas.ts (ccv3CharacterCardSchema, characterBookSchema, lorebookEntrySchema, ccv3SessionSchema, chatMessageSchema, createSessionRequestSchema, sendMessageRequestSchema, sendMessageResponseSchema)
- [x] T006 [P] Create character card loader service in src/lib/ccv3/character-service.ts (loadCharacter, validateCharacter, getCharacterList, getCharacterById)
- [x] T007 Setup session store using Map for in-memory persistence in src/lib/ccv3/session-manager.ts
- [x] T008 Create base template context interface in src/lib/ccv3/types.ts (TemplateContext, CCV3Context)

**Checkpoint**: Foundation ready - user story implementation can now begin in parallel

---

## Phase 3: User Story 1 - Create and Use Native CCV3 Character Templates (Priority: P1) 🎯 MVP

**Goal**: System supports native CCV3 character card format directly without conversion, generating conversational text responses

**Independent Test**: Create a CCV3 character card, load it into the system, and have a basic conversation that respects the character's persona without any game-like choices or mechanics

### Implementation for User Story 1

- [x] T009 [P] [US1] Implement character card validation logic in src/lib/ccv3/character-service.ts (validateCCV3Card function)
- [x] T010 [P] [US1] Create session initialization logic in src/lib/ccv3/session-manager.ts (createSession, initializeContext)
- [x] T011 [P] [US1] Create first message handling in src/lib/ccv3/session-manager.ts (sendFirstMessage, handleFirstMes)
- [x] T012 [US1] Implement basic character response generation in src/lib/ccv3/template-engine.ts (composeBasicPrompt, generateResponse)
- [x] T013 [US1] Create character listing API route in src/app/api/ccv3/characters/route.ts (GET /api/ccv3/characters)
- [x] T014 [US1] Create character details API route in src/app/api/ccv3/characters/[characterId]/route.ts (GET /api/ccv3/characters/{characterId})
- [x] T015 [US1] Create session creation API route in src/app/api/ccv3/create-session/route.ts (POST /api/ccv3/create-session)
- [x] T016 [US1] Create basic chat UI page in src/app/ccv3-chat/page.tsx
- [x] T017 [US1] Create character card example file in /cards/elder-sage.json (from quickstart.md)

**Checkpoint**: User Story 1 complete - users can load CCV3 cards and have basic conversations with first_mes greeting

---

## Phase 4: User Story 2 - Intelligent Lorebook Integration (Priority: P1)

**Goal**: Lorebook entries are automatically referenced when relevant, with 85%+ accuracy keyword detection and relevance scoring

**Independent Test**: Create a character with lorebook entries containing specific keywords, mention those keywords in conversation, and verify the character naturally incorporates the lorebook information

### Implementation for User Story 2

- [ ] T018 [P] [US2] Create lorebook entry model and utilities in src/lib/ccv3/lorebook-engine.ts (LorebookEngine class)
- [ ] T019 [P] [US2] Implement keyword matching algorithm in src/lib/ccv3/lorebook-engine.ts (searchLorebook, buildInvertedIndex, calculateRelevanceScore)
- [ ] T020 [P] [US2] Create lorebook context manager in src/lib/ccv3/lorebook-engine.ts (LorebookContext class, manageContext, trackActivations)
- [ ] T021 [US2] Integrate lorebook search into template engine in src/lib/ccv3/template-engine.ts (composePromptWithLorebook, injectLorebookEntries)
- [ ] T022 [US2] Create lorebook activation tracking in src/lib/ccv3/session-manager.ts (updateLorebookMetadata, trackInjectionCount)
- [ ] T023 [US2] Add lorebook entries to character card example in /cards/elder-sage.json (include dragon, magic entries from quickstart.md)

**Checkpoint**: User Story 2 complete - lorebook entries activate with 85%+ accuracy when keywords mentioned

---

## Phase 5: User Story 3 - Template Engine Flexibility (Priority: P2)

**Goal**: Template engine provides fine-grained control over prompt composition from character data, history, and lorebook

**Independent Test**: Create custom template configurations that affect prompt composition, verify character responses change according to template settings

### Implementation for User Story 3

- [ ] T024 [P] [US3] Integrate @huggingface/jinja Environment in src/lib/ccv3/template-engine.ts (Environment setup, Template compilation)
- [ ] T025 [P] [US3] Create CCV3 prompt template structure in src/lib/ccv3/template-engine.ts (CCV3_PROMPT_TEMPLATE, templateVariables)
- [ ] T026 [US3] Implement advanced prompt composition in src/lib/ccv3/template-engine.ts (composePrompt, renderTemplate, addConditionals)
- [ ] T027 [US3] Create conversation history integration in src/lib/ccv3/template-engine.ts (includeHistory, formatMessages, handleContextWindow)
- [ ] T028 [US3] Implement token budget management in src/lib/ccv3/template-engine.ts (calculateTokenCount, optimizeContext, trimToBudget)
- [ ] T029 [US3] Add template configuration options in src/lib/ccv3/types.ts (TemplateConfig interface)

**Checkpoint**: User Story 3 complete - template engine flexibly composes prompts from all data sources

---

## Phase 6: User Story 4 - Session Persistence and Management (Priority: P2)

**Goal**: Conversations persist across browser sessions with full history, metadata, and lorebook activation tracking

**Independent Test**: Start a conversation, close browser, reopen it, verify full conversation history and character state are preserved

### Implementation for User Story 4

- [ ] T030 [P] [US4] Enhance session storage in src/lib/ccv3/session-manager.ts (saveSession, loadSession, sessionExpiry)
- [ ] T031 [P] [US4] Create session list API route in src/app/api/ccv3/sessions/route.ts (GET /api/ccv3/sessions)
- [ ] T032 [P] [US4] Create session details API route in src/app/api/ccv3/session/[sessionId]/route.ts (GET /api/ccv3/session/{sessionId})
- [ ] T033 [US4] Create send message API route in src/app/api/ccv3/send-message/route.ts (POST /api/ccv3/send-message)
- [ ] T034 [US4] Create delete session API route in src/app/api/ccv3/session/[sessionId]/route.ts (DELETE /api/ccv3/session/{sessionId})
- [ ] T035 [US4] Implement message history tracking in src/lib/ccv3/session-manager.ts (addMessage, getHistory, compressHistory)
- [ ] T036 [US4] Add comprehensive session metadata in src/lib/ccv3/session-manager.ts (trackTokenUsage, trackLorebookActivations, updateStats)
- [ ] T037 [US4] Create session recovery logic in src/lib/ccv3/session-manager.ts (recoverSession, validateSession, handleExpiry)

**Checkpoint**: User Story 4 complete - sessions persist with full context across browser sessions

---

## Phase 7: User Story 5 - Performance and Scalability (Priority: P3)

**Goal**: System handles 50+ concurrent sessions with <3s average response time, 100ms lorebook matching

**Independent Test**: Create multiple concurrent sessions, measure response times and system resource usage

### Implementation for User Story 5

- [ ] T038 [P] [US5] Implement lorebook indexing optimization in src/lib/ccv3/lorebook-engine.ts (buildIndex, cacheCompiledPatterns, optimizeSearch)
- [ ] T039 [P] [US5] Create context compression for long conversations in src/lib/ccv3/template-engine.ts (compressHistory, summarizeMessages, maintainContextWindow)
- [ ] T040 [US5] Add performance monitoring in src/lib/ccv3/session-manager.ts (measureResponseTime, trackMetrics, logPerformance)
- [ ] T041 [US5] Implement session cleanup and expiry in src/lib/ccv3/session-manager.ts (cleanupExpiredSessions, manageMemory, autoExpiry)
- [ ] T042 [US5] Add concurrent request handling in src/lib/ccv3/session-manager.ts (handleConcurrent, lockSessions, preventConflicts)
- [ ] T043 [US5] Create performance test scenarios in tests/performance/ (load testing, concurrent sessions, response time benchmarks)

**Checkpoint**: User Story 5 complete - system handles 50+ concurrent sessions efficiently

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Improvements that affect multiple user stories

- [ ] T044 [P] Add comprehensive error handling in all CCV3 modules (handleValidationErrors, handleApiErrors, userFriendlyMessages)
- [ ] T045 [P] Add logging throughout CCV3 system (characterLoading, lorebookMatching, sessionOperations, performanceMetrics)
- [ ] T046 [P] Create CCV3 API documentation in src/app/api/ccv3/README.md
- [ ] T047 [P] Add environment configuration in .env.example (CCV3 settings, token limits, performance options)
- [ ] T048 Run quickstart.md validation - test elder-sage character example end-to-end
- [ ] T049 Create example character cards in /cards/ directory (additional examples beyond elder-sage.json)

**Checkpoint**: CCV3 system production-ready with all user stories functional

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies - can start immediately
- **Foundational (Phase 2)**: Depends on Setup completion - BLOCKS all user stories
- **User Stories (Phase 3+)**: All depend on Foundational phase completion
  - User stories can then proceed in parallel (if staffed)
  - Or sequentially in priority order (P1 → P2 → P3)
- **Polish (Final Phase)**: Depends on all desired user stories being complete

### User Story Dependencies

- **User Story 1 (P1)**: Can start after Foundational (Phase 2) - No dependencies on other stories
- **User Story 2 (P1)**: Can start after Foundational (Phase 2) - Should integrate with US1 but independently testable
- **User Story 3 (P2)**: Can start after Foundational (Phase 2) - Builds on US1, US2 but independently testable
- **User Story 4 (P2)**: Can start after Foundational (Phase 2) - Uses all previous stories but independently testable
- **User Story 5 (P3)**: Can start after Foundational (Phase 2) - Optimizes all previous stories but independently testable

### Within Each User Story

- Core implementation before advanced features
- Story complete before moving to next priority
- Each story adds value without breaking previous stories

### Parallel Opportunities

- All Setup tasks marked [P] can run in parallel
- All Foundational tasks marked [P] can run in parallel (within Phase 2)
- Once Foundational phase completes, User Stories 1 and 2 (both P1) can start in parallel
- All tasks within a user story marked [P] can run in parallel
- Different user stories can be worked on in parallel by different team members

---

## Parallel Example: User Story 1 & 2 (Both P1)

```bash
# Launch these in parallel after Foundational phase:
Task: "Implement character card validation logic in src/lib/ccv3/character-service.ts"
Task: "Create lorebook entry model and utilities in src/lib/ccv3/lorebook-engine.ts"
Task: "Create session initialization logic in src/lib/ccv3/session-manager.ts"
Task: "Implement keyword matching algorithm in src/lib/ccv3/lorebook-engine.ts"

# Continue parallel execution:
Task: "Create first message handling in src/lib/ccv3/session-manager.ts"
Task: "Create lorebook context manager in src/lib/ccv3/lorebook-engine.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (CRITICAL - blocks all stories)
3. Complete Phase 3: User Story 1
4. **STOP and VALIDATE**: Test User Story 1 independently with elder-sage.json example
5. Deploy/demo if ready

### Incremental Delivery

1. Complete Setup + Foundational → Foundation ready
2. Add User Story 1 → Test independently → Deploy/Demo (MVP!)
3. Add User Story 2 → Test independently with lorebook → Deploy/Demo
4. Add User Story 3 → Test with custom templates → Deploy/Demo
5. Add User Story 4 → Test with session persistence → Deploy/Demo
6. Add User Story 5 → Test with concurrent load → Deploy/Demo
7. Each story adds value without breaking previous stories

### Parallel Team Strategy

With multiple developers:

1. Team completes Setup + Foundational together
2. Once Foundational is done:
   - Developer A: User Story 1 (Native CCV3 Templates)
   - Developer B: User Story 2 (Lorebook Integration)
3. After US1 & US2 complete:
   - Developer C: User Story 3 (Template Engine)
   - Developer A: User Story 4 (Session Persistence)
4. After all P1-P2 complete:
   - Developer B: User Story 5 (Performance)
5. Polish phase: All developers contribute

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps task to specific user story for traceability
- Each user story should be independently completable and testable
- Commit after each task or logical group
- Stop at any checkpoint to validate story independently
- Avoid: vague tasks, same file conflicts, cross-story dependencies that break independence
- Focus on native CCV3 architecture - NO conversion to game templates
- Use @huggingface/jinja for template engine (from research.md decisions)
- In-memory storage for MVP (will add database in future roadmap)
- 7 core entities from data-model.md must all be implemented across user stories
