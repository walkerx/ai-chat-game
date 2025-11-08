# Implementation Plan: Direct Character Chat with CCV3

**Branch**: `002-ccv3-character-chat` | **Date**: 2025-11-08 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/002-ccv3-character-chat/spec.md`

**Note**: This template is filled in by the `/speckit.plan` command. See `.specify/templates/commands/plan.md` for the execution workflow.

## Summary

The feature enables users to directly start conversations with CCV3 character cards without using game templates. Users load character cards from @cards directory (e.g., @cards/【Idol Project X】.json) and immediately begin chatting. The system integrates CCV3 lorebook entries, maintains conversation context, and persists sessions. Key integration with existing GameEngine and CCV3 adapter required. Uses in-memory storage for MVP, TypeScript strict mode, Zod validation for all AI responses.

## Technical Context

**Language/Version**: TypeScript 5.0+ with strict mode enabled (project standard)
**Primary Dependencies**: Next.js 14, React 18, OpenAI SDK 4.x, Anthropic SDK 0.20.x, Zod 3.22+ for validation
**Storage**: In-memory Map for MVP (following Constitution V), transitioning to database later
**Testing**: Jest, TypeScript compiler (tsc --noEmit), ESLint with project config
**Target Platform**: Web application (Next.js), desktop and mobile browsers
**Project Type**: Web application (Next.js 14 with App Router)
**Performance Goals**: Response time <2s for chat turns, support 100+ concurrent sessions
**Constraints**: 12,000 token context window (automatic compression), must validate all AI responses with Zod
**Scale/Scope**: 10-50 concurrent users, 100-500 active sessions, 10-20 CCV3 character cards

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

**Template Architecture (Principle I)**: Does feature use or extend the 4-layer template system (base/genre/world/instance)? If yes, ensure proper precedence and self-contained design. If no, justify why alternative approach is needed.

✅ **PASS** - This feature does NOT use the 4-layer template system intentionally. It provides a direct chat interface for CCV3 characters, which is a separate use case from the game engine templates. The feature integrates with the existing GameEngine via `createSessionFromCCV3()` method, which uses the CCV3 adapter to convert character cards into a game template. This is justified because CCV3 characters are player-driven conversations (not game scenarios) and require immediate interaction without template selection complexity.

**Type Safety (Principle II)**: Are all AI interactions, API boundaries, and data models using TypeScript with strict mode? Are all AI responses validated with Zod schemas? If any areas lack typing/validation, identify them.

✅ **PASS** - All code will use TypeScript strict mode. CCV3 character data will be typed with interfaces. All AI responses from OpenAI/Anthropic will be validated using Zod schemas before processing. API endpoints will have typed request/response bodies. The existing `PromptTemplateEngine.validateResponse()` method will be extended to handle CCV3 character conversations.

**Modular Design (Principle III)**: Does the design follow single responsibility with clear module boundaries? Are modules interacting only through public interfaces? Identify the key modules and their responsibilities.

✅ **PASS** - Key modules:
- `CCV3ChatSession` (new): Manages character chat sessions, message history, lorebook context
- `CCV3CharacterService` (new): Loads and validates CCV3 character cards, extracts persona and lorebook
- `GameEngine.createSessionFromCCV3()` (existing): Converts CCV3 to game session
- Existing modules: `GameEngine`, `TemplateEngine`, `AIProviderFactory` - all public interfaces preserved

**Validation Coverage (Principle IV)**: Are all external inputs (user input, AI responses, API calls) validated? Are API endpoints validating request/response payloads? Are template schemas validating before state updates?

✅ **PASS** - All inputs validated:
- User messages: sanitized and length-checked
- CCV3 character cards: schema validation for required fields
- AI responses: Zod schema validation before state updates
- API endpoints: request/response payload validation with Zod
- Session state: validated before persistence

**Simplicity First (Principle V)**: Is this starting with the simplest viable solution? Are we avoiding premature complexity? Is the storage solution appropriate for current MVP stage (in-memory before DB)?

✅ **PASS** - MVP approach:
- Uses in-memory Map storage (existing GameEngine pattern)
- Simple chat interface without advanced features
- Direct CCV3 card loading without complex setup
- Database integration deferred until user feedback indicates need

**Compliance**: All gates pass. No violations.

---

## Post-Phase 1 Constitution Re-Check

*Re-evaluated after completing data model and API contracts*

**Template Architecture (Principle I)**: Design still aligns with decision - CCV3 chat is separate from game templates, uses adapter pattern correctly.

**Type Safety (Principle II)**: ✅ Full compliance:
- All API contracts use TypeScript with Zod validation
- Data models defined as TypeScript interfaces
- All AI responses validated with Zod schemas
- OpenAPI spec defines all request/response types

**Modular Design (Principle III)**: ✅ Clear module boundaries:
- `CCV3ChatSession`: Session management
- `CCV3CharacterService`: Character card loading
- `CCV3Chat` API routes: HTTP interface
- All modules interact through public interfaces
- No circular dependencies

**Validation Coverage (Principle IV)**: ✅ All boundaries validated:
- API requests: Zod schema validation
- CCV3 cards: Required field checks
- AI responses: Schema validation before state update
- User messages: Sanitization and length checks
- Session state: Type-safe with TypeScript

**Simplicity First (Principle V)**: ✅ MVP-appropriate design:
- In-memory storage (no DB complexity)
- REST API (no WebSocket overhead)
- Character selection page (simple UI)
- Extends existing GameEngine (DRY)
- Deferring: auth, database, advanced features

**Status**: All 5 constitutional gates pass both before and after Phase 1. Design is compliant and ready for implementation.

## Project Structure

### Documentation (this feature)

```text
specs/002-ccv3-character-chat/
├── plan.md              # This file (/speckit.plan command output)
├── research.md          # Phase 0 output (/speckit.plan command)
├── data-model.md        # Phase 1 output (/speckit.plan command)
├── quickstart.md        # Phase 1 output (/speckit.plan command)
├── contracts/           # Phase 1 output (/speckit.plan command)
├── spec.md              # Feature specification
├── spec-zh.md           # Bilingual specification
└── checklists/          # Quality validation checklists
    ├── requirements.md
    └── requirements-zh.md
```

### Source Code (repository root)

The feature extends the existing Next.js 14 application structure. New/modified files:

```text
src/
├── app/
│   ├── api/
│   │   ├── ccv3/
│   │   │   ├── create-session/     # Create CCV3 chat session
│   │   │   ├── load/               # Load character card
│   │   │   └── process-message/    # Process chat message
│   │   └── game/                   # Existing game routes
│   │
│   ├── ccv3-chat/                  # New: Direct chat page
│   │   └── page.tsx
│   │
│   ├── characters/                 # New: Character selection page
│   │   └── page.tsx
│   │
│   └── game/                       # Existing: Game engine pages
│
├── lib/
│   ├── ccv3-chat.ts                # New: CCV3 chat session management
│   ├── ccv3-character-service.ts   # New: Character card service
│   ├── game-engine.ts              # Modified: Add CCV3 session methods
│   ├── ccv3-adapter-simple.ts      # Existing: CCV3 adapter
│   └── types.ts                    # Modified: Add CCV3 chat types
│
└── components/
    ├── CCV3Chat.tsx                # New: Chat interface component
    ├── CharacterCard.tsx           # New: Character card display
    └── GameChat.tsx                # Modified: Extend for CCV3

tests/
├── ccv3-character.test.ts          # New: Character service tests
├── ccv3-chat.test.ts               # New: Chat session tests
└── integration/
    └── ccv3-chat-e2e.test.ts       # New: End-to-end chat tests
```

**Structure Decision**: Web application using Next.js 14 App Router. The feature adds two new page routes (`/ccv3-chat` and `/characters`) and API routes under `/api/ccv3/`. All modifications extend existing modules without breaking changes.

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| [e.g., 4th project] | [current need] | [why 3 projects insufficient] |
| [e.g., Repository pattern] | [specific problem] | [why direct DB access insufficient] |
