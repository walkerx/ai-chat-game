# Research Findings: Direct Character Chat with CCV3

**Date**: 2025-11-08
**Feature**: 002-ccv3-character-chat

## Research Objectives

The planning phase identified the following areas requiring research to ensure proper implementation:

1. **CCV3 Card Format Details**: Understanding CCV3 specification structure
2. **Lorebook Integration Patterns**: Best practices for knowledge injection
3. **Session Management Strategy**: Handling multiple concurrent chat sessions
4. **Context Compression Techniques**: Managing token limits in long conversations
5. **Integration with Existing Codebase**: Leveraging current GameEngine and CCV3 adapter

---

## Decision 1: CCV3 Card Format and Validation

**Decision**: Use strict Zod schema validation for CCV3 cards following existing patterns

**Rationale**: The codebase already has a working CCV3 adapter (`ccv3-adapter-simple.ts`) that successfully parses CCV3 format. We should extend this with:
- Zod schema validation for all CCV3 card fields
- Required field checks (name, system_prompt, personality)
- Optional field handling (lorebook, assets, creator_notes)
- Clear error messages for malformed cards

**Alternatives Considered**:
- Custom JSON parsing: Rejected - Zod provides better type safety and validation
- Type-only validation: Rejected - Need runtime validation for external data

---

## Decision 2: Lorebook Integration Strategy

**Decision**: Implement key-based lorebook entry matching with context injection

**Rationale**: CCV3 lorebook entries contain `keys` arrays that should trigger when conversation topics match. Implementation approach:
- Store lorebook entries in `CCV3ChatSession` with their keys
- For each user message, check for key matches
- Inject matched lorebook content into the system prompt/context
- Limit to top 3 most relevant entries to prevent context overflow
- Use existing `PromptTemplateEngine` composition logic

**Alternatives Considered**:
- AI-based relevance scoring: Too complex for MVP
- All entries always: Would exceed token limits
- User-triggered only: Less immersive

---

## Decision 3: Session Management Architecture

**Decision**: Reuse existing GameEngine session system with CCV3-specific extensions

**Rationale**: The codebase already has `GameEngine.sessionStore` Map and `createSessionFromCCV3()` method. We should:
- Extend this method to create CCV3-specific session state
- Add CCV3 chat session tracking in existing sessionStore
- Use same session ID generation pattern
- Integrate with existing `getSession()` and `getUserSessions()` methods
- Add CCV3-specific metadata to session object

**Alternatives Considered**:
- Separate CCV3 session store: Rejected - unnecessary duplication
- New SessionManager class: Rejected - violates DRY, existing GameEngine works
- Database from start: Rejected - Constitution V mandates in-memory for MVP

---

## Decision 4: Context Compression for Long Conversations

**Decision**: Implement sliding window with summarization (same as TemplateEngine)

**Rationale**: The codebase already has `TemplateEngine.compressHistory()` that keeps last 10 messages. For CCV3 chat:
- Keep last 10 message exchanges
- Generate summary of older history every 20 messages
- Preserve character persona and lorebook context
- Use AI to generate summaries (same as game engine)
- Maintain 12,000 token limit including persona, lorebook, and history

**Alternatives Considered**:
- Token counting per message: More accurate but complex
- Fixed window: Loses important context
- No compression: Would hit token limits quickly

---

## Decision 5: API Endpoint Design

**Decision**: RESTful API endpoints following existing patterns

**Rationale**: Use Next.js App Router API routes matching existing `/api/game/*` structure:

**New Endpoints**:
- `POST /api/ccv3/create-session` - Creates new chat session from character card
- `POST /api/ccv3/send-message` - Sends message and gets character response
- `GET /api/ccv3/session/[id]` - Retrieves session state
- `GET /api/ccv3/sessions` - Lists user's CCV3 chat sessions
- `GET /api/ccv3/characters` - Lists available character cards

**Alternatives Considered**:
- WebSocket for real-time: Overkill for MVP
- GraphQL: More complex than needed
- Single endpoint: Less RESTful, harder to cache

---

## Decision 6: Frontend Component Architecture

**Decision**: Reuse GameChat component with CCV3-specific modifications

**Rationale**: The existing `GameChat.tsx` component already handles:
- Message display
- User input
- Session loading
- Status management

For CCV3 chat:
- Extend GameChat with CCV3-specific styling
- Add character card display
- Simplify UI (no game stats, no choice buttons)
- Add "Characters" page for selection
- Reuse message bubble components

**Alternatives Considered**:
- New chat component: Violates DRY, GameChat works well
- WebSocket chat: Unnecessary complexity
- External chat library: Less control, integration issues

---

## Summary of Key Decisions

| Area | Decision | Rationale |
|------|----------|-----------|
| **CCV3 Validation** | Zod schema validation | Type safety, existing pattern |
| **Lorebook** | Key-based matching | Simple, effective, CCV3 standard |
| **Sessions** | Reuse GameEngine | DRY, existing infrastructure |
| **Context** | Sliding window + summary | Proven pattern, token limits |
| **API** | REST endpoints | Simple, cacheable, existing pattern |
| **Frontend** | Extend GameChat | DRY, proven component |

## Next Steps for Implementation

1. Create Zod schemas for CCV3 character cards
2. Extend GameEngine with CCV3 session methods
3. Build CCV3 chat API routes
4. Create character selection page
5. Extend chat UI components
6. Add comprehensive tests
7. Document API with examples

---

**Research Completion**: 2025-11-08
**Status**: All research objectives completed, ready for Phase 1 design
